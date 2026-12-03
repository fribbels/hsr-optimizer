import { isEligibleRaw } from 'leaderboard/ingest/eligibility'
import type { ParsedProfile } from 'leaderboard/ingest/exportParser'
import {
  computePreFilterSubstatScore,
  extractPreFilterSubstats,
  type PreFilterSubstatScore,
} from 'leaderboard/ingest/preFilterExtractor'
import type { MinifiedCharacter } from 'leaderboard/shared/profileCompression'
import type {
  LeaderboardScoringCharacter,
  LeaderboardScoringProfile,
} from 'leaderboard/shared/types'
import type { UnconvertedCharacter } from 'lib/importer/characterConverter'
import { prepareScoringMetadata } from 'lib/relics/scoring/scoringMetadata'
import type { ScorerMetadata } from 'lib/relics/scoring/types'
import {
  CONFIG_DISPLAY_ORDER,
  getConfig,
  hasConfig,
} from 'lib/scoring/scoringConfig'
import { getGameMetadata } from 'lib/state/gameMetadata'
import type { CharacterId } from 'types/character'
import type { ScoringMetadata } from 'types/metadata'

type PreFilterWeights = Record<string, number>

type PreFilterCandidate = {
  uid: string,
  fetchedAt: number,
  payloadHash: string,
  unconverted: UnconvertedCharacter,
  minified: MinifiedCharacter,
  charId: CharacterId,
  // One entry per weight set from resolvePreFilterWeightSets, same order.
  scores: PreFilterSubstatScore[],
}

// One weight set per distinct config weighting: a config's prefilterWeights, or the
// character's stats when it has none. A heal board that ignores crit then ranks
// candidates by its own weights instead of the character's crit-weighted stats.
export function resolvePreFilterWeightSets(
  scoringMetadata: ScoringMetadata,
  characterStats: PreFilterWeights,
): PreFilterWeights[] {
  const sets: PreFilterWeights[] = []
  const seen = new Set<string>()
  for (const configType of CONFIG_DISPLAY_ORDER) {
    const config = getConfig(scoringMetadata, configType)
    if (!config) continue
    const weights = config.simulation.prefilterWeights ?? characterStats
    const key = JSON.stringify(Object.entries(weights).filter(([, weight]) => weight).sort(([a], [b]) => a.localeCompare(b)))
    if (seen.has(key)) continue
    seen.add(key)
    sets.push(weights)
  }
  return sets
}

export type PreFilterResult = {
  profiles: LeaderboardScoringProfile[],
  eligibleCounts: Map<string, number>,
  totalCounts: Map<string, number>,
}

export function preFilterProfiles(
  profiles: ParsedProfile[],
  topN: number = 100,
): PreFilterResult {
  const candidatesByChar = new Map<string, PreFilterCandidate[]>()
  const totalCountsByChar = new Map<string, number>()
  const weightSetCache = new Map<CharacterId, PreFilterWeights[]>()
  let totalEligible = 0
  let totalSkipped = 0

  for (const profile of profiles) {
    for (const character of profile.characters) {
      const rawCharId = String(character.unconverted.avatarId)
      totalCountsByChar.set(rawCharId, (totalCountsByChar.get(rawCharId) ?? 0) + 1)

      if (!isEligibleRaw(character.unconverted)) {
        totalSkipped++
        continue
      }

      const charId = rawCharId as CharacterId

      const metadata = getGameMetadata().characters[charId]
      if (!metadata?.scoringMetadata || metadata.rarity < 5) {
        totalSkipped++
        continue
      }

      if (!CONFIG_DISPLAY_ORDER.some((ct) => hasConfig(metadata.scoringMetadata, ct))) {
        totalSkipped++
        continue
      }

      const substats = extractPreFilterSubstats(character.unconverted.relicList!)

      let weightSets = weightSetCache.get(charId)
      if (!weightSets) {
        const prepared: ScorerMetadata = prepareScoringMetadata(charId)
        weightSets = resolvePreFilterWeightSets(metadata.scoringMetadata, prepared.stats)
        weightSetCache.set(charId, weightSets)
      }

      if (!candidatesByChar.has(charId)) candidatesByChar.set(charId, [])
      candidatesByChar.get(charId)!.push({
        uid: profile.uid,
        fetchedAt: profile.fetchedAt,
        payloadHash: profile.payloadHash,
        unconverted: character.unconverted,
        minified: character.minified,
        charId,
        scores: weightSets.map((weights) => computePreFilterSubstatScore(substats, weights)),
      })
      totalEligible++
    }
  }

  const survivorsByProfile = new Map<string, LeaderboardScoringCharacter[]>()
  const profileMeta = new Map<string, { fetchedAt: number, payloadHash: string }>()
  let totalSurvivors = 0

  // Union of top-N lists: per weight set, one ranked with SPD and one without.
  // Ensures SPD-dependent, SPD-independent and every config's builds survive the prefilter.
  for (const [, candidates] of candidatesByChar) {
    const keptLists: PreFilterCandidate[][] = []
    const weightSetCount = candidates[0].scores.length
    for (let set = 0; set < weightSetCount; set++) {
      candidates.sort((a, b) => b.scores[set].score - a.scores[set].score)
      keptLists.push(candidates.slice(0, topN))

      candidates.sort((a, b) => b.scores[set].scoreNoSpd - a.scores[set].scoreNoSpd)
      keptLists.push(candidates.slice(0, topN))
    }

    // Merge the lists, keeping the best rank from any list per candidate
    const bestRank = new Map<string, number>()
    const candidateByKey = new Map<string, PreFilterCandidate>()

    for (const kept of keptLists) {
      for (let i = 0; i < kept.length; i++) {
        const key = `${kept[i].uid}#${kept[i].charId}`
        const rank = i + 1
        const existing = bestRank.get(key)
        if (existing === undefined || rank < existing) {
          bestRank.set(key, rank)
        }
        if (!candidateByKey.has(key)) {
          candidateByKey.set(key, kept[i])
        }
      }
    }

    const merged: { candidate: PreFilterCandidate, rank: number }[] = []
    for (const [key, candidate] of candidateByKey) {
      merged.push({ candidate, rank: bestRank.get(key)! })
    }

    merged.sort((a, b) => a.rank - b.rank)
    totalSurvivors += merged.length

    for (let i = 0; i < merged.length; i++) {
      const { candidate: c, rank } = merged[i]
      if (!survivorsByProfile.has(c.uid)) {
        survivorsByProfile.set(c.uid, [])
        profileMeta.set(c.uid, { fetchedAt: c.fetchedAt, payloadHash: c.payloadHash })
      }
      survivorsByProfile.get(c.uid)!.push({
        unconverted: c.unconverted,
        minified: c.minified,
        preFilterRank: rank,
        qualityOrder: i,
      })
    }
  }

  const filteredProfiles: LeaderboardScoringProfile[] = []
  for (const [uid, characters] of survivorsByProfile) {
    const meta = profileMeta.get(uid)!
    filteredProfiles.push({
      uid,
      fetchedAt: meta.fetchedAt,
      payloadHash: meta.payloadHash,
      characters,
    })
  }

  console.log(`Pre-filter: ${totalEligible} eligible across ${candidatesByChar.size} characters, ${totalSkipped} skipped`)
  console.log(`Pre-filter: kept ${totalSurvivors} candidates across ${filteredProfiles.length} profiles (top ${topN} per character)`)

  const eligibleCounts = new Map<string, number>()
  for (const [charId, candidates] of candidatesByChar) {
    eligibleCounts.set(charId, candidates.length)
  }

  return { profiles: filteredProfiles, eligibleCounts, totalCounts: totalCountsByChar }
}
