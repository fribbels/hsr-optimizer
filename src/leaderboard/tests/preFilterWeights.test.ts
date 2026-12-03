import { resolvePreFilterWeightSets } from 'leaderboard/ingest/preFilter'
import { Stats } from 'lib/constants/constants'
import type {
  ScoringMetadata,
  SimulationMetadata,
} from 'types/metadata'
import {
  describe,
  expect,
  test,
} from 'vitest'

const CHARACTER_STATS = { [Stats.HP_P]: 1, [Stats.SPD]: 1, [Stats.CD]: 1, [Stats.ATK]: 0 }
const HEAL_WEIGHTS = { [Stats.HP_P]: 1, [Stats.SPD]: 1 }

function sim(prefilterWeights?: SimulationMetadata['prefilterWeights']): SimulationMetadata {
  return { prefilterWeights } as SimulationMetadata
}

function metadata(sims: Partial<Pick<ScoringMetadata, 'simulation' | 'healSimulation' | 'supportSimulation'>>): ScoringMetadata {
  return sims as ScoringMetadata
}

describe('resolvePreFilterWeightSets', () => {
  test('configs without prefilter weights share the character weights', () => {
    expect(resolvePreFilterWeightSets(metadata({ simulation: sim(), healSimulation: sim() }), CHARACTER_STATS))
      .toEqual([CHARACTER_STATS])
  })

  test('a config with its own weights adds a second ranking', () => {
    expect(resolvePreFilterWeightSets(metadata({ simulation: sim(), healSimulation: sim(HEAL_WEIGHTS) }), CHARACTER_STATS))
      .toEqual([CHARACTER_STATS, HEAL_WEIGHTS])
  })

  test('a single config with its own weights replaces the character weights', () => {
    expect(resolvePreFilterWeightSets(metadata({ supportSimulation: sim(HEAL_WEIGHTS) }), CHARACTER_STATS))
      .toEqual([HEAL_WEIGHTS])
  })

  test('weights equal apart from zero entries are deduplicated', () => {
    const sameAsCharacter = { [Stats.HP_P]: 1, [Stats.SPD]: 1, [Stats.CD]: 1 }
    expect(resolvePreFilterWeightSets(metadata({ simulation: sim(), healSimulation: sim(sameAsCharacter) }), CHARACTER_STATS))
      .toEqual([CHARACTER_STATS])
  })
})
