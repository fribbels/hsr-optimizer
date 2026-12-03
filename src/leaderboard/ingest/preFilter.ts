import { isEligibleRaw } from 'leaderboard/ingest/eligibility'
import {
  computePreFilterSubstatScore,
  extractPreFilterSubstats,
  type PreFilterSubstatScore,
} from 'leaderboard/ingest/preFilterExtractor'
import { stableJson } from 'leaderboard/shared/hash'
import type { UnconvertedCharacter } from 'lib/importer/characterConverter'
import { applyFlatStatScaling } from 'lib/relics/scoring/scoringConstants'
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
  rowIndex: number,
  characterIndex: number,
  charId: CharacterId,
  // One entry per weight set from resolvePreFilterWeightSets, same order.
  scores: PreFilterSubstatScore[],
}

type RankedCandidate = {
  candidate: PreFilterCandidate,
  // Best 1-based rank across every top-N list the candidate made.
  rank: number,
}

// Adds the first topN of the sorted candidates, keeping each candidate's best rank.
function keepTopN(keptByKey: Map<string, RankedCandidate>, sorted: PreFilterCandidate[], topN: number): void {
  const count = Math.min(topN, sorted.length)
  for (let i = 0; i < count; i++) {
    const candidate = sorted[i]
    const key = `${candidate.uid}#${candidate.charId}`
    const kept = keptByKey.get(key)
    if (!kept) {
      keptByKey.set(key, { candidate, rank: i + 1 })
    } else if (i + 1 < kept.rank) {
      kept.rank = i + 1
    }
  }
}

// Returns one weight set per distinct board weighting: the board's prefilterWeights
// if it has them, otherwise the character's weights. Custom weights get the same
// flat stat scaling as the character's weights. Boards with identical weights share a set.
export function resolvePreFilterWeightSets(
  scoringMetadata: ScoringMetadata,
  characterStats: PreFilterWeights,
): PreFilterWeights[] {
  const sets: PreFilterWeights[] = []
  const seen = new Set<string>()
  for (const configType of CONFIG_DISPLAY_ORDER) {
    const config = getConfig(scoringMetadata, configType)
    if (!config) continue
    const customWeights = config.simulation.prefilterWeights
    const weights = customWeights ? { ...customWeights } : characterStats
    if (customWeights) applyFlatStatScaling(weights)
    const key = stableJson(Object.fromEntries(Object.entries(weights).filter(([, weight]) => weight)))
    if (seen.has(key)) continue
    seen.add(key)
    sets.push(weights)
  }
  return sets
}

export type PreFilterSurvivor = {
  rowIndex: number,
  characterIndex: number,
  preFilterRank: number,
  qualityOrder: number,
}

export type PreFilterSelection = {
  // Map order determines profile order during scoring.
  survivorsByUid: Map<string, PreFilterSurvivor[]>,
  eligibleCounts: Map<string, number>,
  totalCounts: Map<string, number>,
}

export class PreFilterCollector {
  private readonly candidatesByChar = new Map<string, PreFilterCandidate[]>()
  private readonly totalCountsByChar = new Map<string, number>()
  private readonly weightSetCache = new Map<CharacterId, PreFilterWeights[]>()
  private totalEligible = 0
  private totalSkipped = 0

  add(uid: string, rowIndex: number, characterIndex: number, unconverted: UnconvertedCharacter): void {
    const rawCharId = String(unconverted.avatarId)
    this.totalCountsByChar.set(rawCharId, (this.totalCountsByChar.get(rawCharId) ?? 0) + 1)

    if (!isEligibleRaw(unconverted)) {
      this.totalSkipped++
      return
    }

    const charId = rawCharId as CharacterId

    const metadata = getGameMetadata().characters[charId]
    if (!metadata?.scoringMetadata || metadata.rarity < 5) {
      this.totalSkipped++
      return
    }

    if (!CONFIG_DISPLAY_ORDER.some((ct) => hasConfig(metadata.scoringMetadata, ct))) {
      this.totalSkipped++
      return
    }

    const substats = extractPreFilterSubstats(unconverted.relicList!)

    let weightSets = this.weightSetCache.get(charId)
    if (!weightSets) {
      const prepared: ScorerMetadata = prepareScoringMetadata(charId)
      weightSets = resolvePreFilterWeightSets(metadata.scoringMetadata, prepared.stats)
      this.weightSetCache.set(charId, weightSets)
    }

    if (!this.candidatesByChar.has(charId)) this.candidatesByChar.set(charId, [])
    this.candidatesByChar.get(charId)!.push({
      uid,
      rowIndex,
      characterIndex,
      charId,
      scores: weightSets.map((weights) => computePreFilterSubstatScore(substats, weights)),
    })
    this.totalEligible++
  }

  select(topN: number): PreFilterSelection {
    const survivorsByUid = new Map<string, PreFilterSurvivor[]>()
    let totalSurvivors = 0

    // Union of top-N lists: per weight set, one ranked with SPD and one without.
    // Ensures SPD-dependent, SPD-independent and every config's builds survive the prefilter.
    for (const [, candidates] of this.candidatesByChar) {
      const keptByKey = new Map<string, RankedCandidate>()
      const weightSetCount = candidates[0].scores.length
      for (let set = 0; set < weightSetCount; set++) {
        candidates.sort((a, b) => b.scores[set].score - a.scores[set].score)
        keepTopN(keptByKey, candidates, topN)

        candidates.sort((a, b) => b.scores[set].scoreNoSpd - a.scores[set].scoreNoSpd)
        keepTopN(keptByKey, candidates, topN)
      }

      const merged = [...keptByKey.values()].sort((a, b) => a.rank - b.rank)
      totalSurvivors += merged.length

      for (let i = 0; i < merged.length; i++) {
        const { candidate: c, rank } = merged[i]
        if (!survivorsByUid.has(c.uid)) {
          survivorsByUid.set(c.uid, [])
        }
        survivorsByUid.get(c.uid)!.push({
          rowIndex: c.rowIndex,
          characterIndex: c.characterIndex,
          preFilterRank: rank,
          qualityOrder: i,
        })
      }
    }

    console.log(`Pre-filter: ${this.totalEligible} eligible across ${this.candidatesByChar.size} characters, ${this.totalSkipped} skipped`)
    console.log(`Pre-filter: kept ${totalSurvivors} candidates across ${survivorsByUid.size} profiles (top ${topN} per character)`)

    const eligibleCounts = new Map<string, number>()
    for (const [charId, candidates] of this.candidatesByChar) {
      eligibleCounts.set(charId, candidates.length)
    }

    return { survivorsByUid, eligibleCounts, totalCounts: this.totalCountsByChar }
  }
}
