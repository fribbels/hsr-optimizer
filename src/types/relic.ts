import type {
  MainStats,
  Parts,
  Sets,
  StatsValues,
  SubStats,
} from 'lib/constants/constants'
import type { AugmentedStats } from 'lib/relics/relicAugmenter'
import type { CharacterId } from 'types/character'

export type RelicId = string
export type RelicGrade = number
export type RelicEnhance = number

export type UnaugmentedRelic =
  & Pick<Relic, 'main' | 'substats' | 'grade' | 'enhance' | 'part' | 'verified' | 'set'>
  & Partial<Pick<Relic, 'id' | 'augmentedStats' | 'initialRolls' | 'ageIndex' | 'locked' | 'discarded' | 'previewSubstats' | 'equippedBy'>>

export type Relic = {
  weightScore: number, // optimiser

  enhance: RelicEnhance,
  equippedBy: CharacterId | undefined,
  grade: RelicGrade,
  id: RelicId,
  verified?: boolean,
  ageIndex?: number,
  locked?: boolean,
  discarded?: boolean,

  main: {
    stat: MainStats,
    value: number,
  },
  condensedStats?: [number, number][], // optimiser
  augmentedStats: AugmentedStats, // optimiser + relicsGrid cv getter
  part: Parts,
  set: Sets,
  substats: RelicSubstatMetadata[],
  previewSubstats: RelicSubstatMetadata[],
  initialRolls: number,
}

export type RelicSubstatMetadata = {
  stat: SubStats,
  value: number,
  rolls?: StatRolls,
  addedRolls?: number,
}

export type StatRolls = {
  high: number,
  mid: number,
  low: number,
}

export type Stat = {
  stat: StatsValues,
  value: number,
}
