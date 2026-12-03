import { isEligibleRaw } from 'leaderboard/ingest/eligibility'
import {
  computePreFilterSubstatScore,
  extractPreFilterSubstats,
} from 'leaderboard/ingest/preFilterExtractor'
import type { UnconvertedCharacter } from 'lib/importer/characterConverter'
import { prepareScoringMetadata } from 'lib/relics/scoring/scoringMetadata'
import type { ScorerMetadata } from 'lib/relics/scoring/types'
import {
  CONFIG_DISPLAY_ORDER,
  hasConfig,
} from 'lib/scoring/scoringConfig'
import { getGameMetadata } from 'lib/state/gameMetadata'
import type { CharacterId } from 'types/character'

type PreFilterCandidate = {
  uid: string,
  rowIndex: number,
  characterIndex: number,
  charId: CharacterId,
  substatScore: number,
  substatScoreNoSpd: number,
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
  private readonly scoringMetadataCache = new Map<CharacterId, ScorerMetadata>()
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

    let prepared = this.scoringMetadataCache.get(charId)
    if (!prepared) {
      prepared = prepareScoringMetadata(charId)
      this.scoringMetadataCache.set(charId, prepared)
    }
    const { score: totalScore, scoreNoSpd: totalScoreNoSpd } = computePreFilterSubstatScore(substats, prepared.stats)

    if (!this.candidatesByChar.has(charId)) this.candidatesByChar.set(charId, [])
    this.candidatesByChar.get(charId)!.push({
      uid,
      rowIndex,
      characterIndex,
      charId,
      substatScore: totalScore,
      substatScoreNoSpd: totalScoreNoSpd,
    })
    this.totalEligible++
  }

  select(topN: number): PreFilterSelection {
    const survivorsByUid = new Map<string, PreFilterSurvivor[]>()
    let totalSurvivors = 0

    // Keep the top builds with and without speed in the score.
    // This gives builds that do not need speed a chance to qualify.
    for (const [, candidates] of this.candidatesByChar) {
      candidates.sort((a, b) => b.substatScore - a.substatScore)
      const keptBySpd = candidates.slice(0, topN)

      candidates.sort((a, b) => b.substatScoreNoSpd - a.substatScoreNoSpd)
      const keptNoSpd = candidates.slice(0, topN)

      const bestRank = new Map<string, number>()
      const candidateByKey = new Map<string, PreFilterCandidate>()

      for (let i = 0; i < keptBySpd.length; i++) {
        const key = `${keptBySpd[i].uid}#${keptBySpd[i].charId}`
        bestRank.set(key, i + 1)
        candidateByKey.set(key, keptBySpd[i])
      }

      for (let i = 0; i < keptNoSpd.length; i++) {
        const key = `${keptNoSpd[i].uid}#${keptNoSpd[i].charId}`
        const rank = i + 1
        const existing = bestRank.get(key)
        if (existing === undefined || rank < existing) {
          bestRank.set(key, rank)
        }
        if (!candidateByKey.has(key)) {
          candidateByKey.set(key, keptNoSpd[i])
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
