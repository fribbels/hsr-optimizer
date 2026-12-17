import { resolvePreFilterWeightSets } from 'leaderboard/ingest/preFilter'
import { computePreFilterSubstatScore } from 'leaderboard/ingest/preFilterExtractor'
import {
  Stats,
  SubStatValues,
} from 'lib/constants/constants'
import type {
  ScoringMetadata,
  SimulationMetadata,
} from 'types/metadata'
import {
  describe,
  expect,
  test,
} from 'vitest'

const CHARACTER_STATS = { [Stats.HP]: 0.4, [Stats.HP_P]: 1, [Stats.SPD]: 1, [Stats.CD]: 1, [Stats.ATK]: 0, [Stats.DEF]: 0 }
const HEAL_WEIGHTS = { [Stats.HP]: 1, [Stats.HP_P]: 1, [Stats.SPD]: 1 }
const PREPARED_HEAL_WEIGHTS = { ...HEAL_WEIGHTS, [Stats.HP]: 0.4, [Stats.ATK]: 0, [Stats.DEF]: 0 }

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
      .toEqual([CHARACTER_STATS, PREPARED_HEAL_WEIGHTS])
  })

  test('a single config with its own weights replaces the character weights', () => {
    expect(resolvePreFilterWeightSets(metadata({ supportSimulation: sim(HEAL_WEIGHTS) }), CHARACTER_STATS))
      .toEqual([PREPARED_HEAL_WEIGHTS])
  })

  test('custom weights are deduplicated after flat stat scaling, ignoring zero entries', () => {
    const sameAsCharacter = { [Stats.HP]: 1, [Stats.HP_P]: 1, [Stats.SPD]: 1, [Stats.CD]: 1 }
    expect(resolvePreFilterWeightSets(metadata({ simulation: sim(), healSimulation: sim(sameAsCharacter) }), CHARACTER_STATS))
      .toEqual([CHARACTER_STATS])
  })

  test('ranks three ATK percent rolls above four flat ATK rolls without mutating the config', () => {
    const customWeights = { [Stats.ATK]: 1, [Stats.ATK_P]: 1, [Stats.SPD]: 1 }
    const [weights] = resolvePreFilterWeightSets(metadata({ supportSimulation: sim(customWeights) }), CHARACTER_STATS)
    const flatScore = computePreFilterSubstatScore([
      { stat: Stats.ATK, value: SubStatValues[Stats.ATK][5].high * 4 },
    ], weights)
    const percentScore = computePreFilterSubstatScore([
      { stat: Stats.ATK_P, value: SubStatValues[Stats.ATK_P][5].high * 3 },
    ], weights)

    expect(percentScore.score).toBeGreaterThan(flatScore.score)
    expect(percentScore.scoreNoSpd).toBeGreaterThan(flatScore.scoreNoSpd)
    expect(customWeights).toEqual({ [Stats.ATK]: 1, [Stats.ATK_P]: 1, [Stats.SPD]: 1 })
  })

  test('flat and SPD entries in custom weights do not change scores', () => {
    const substats = [
      { stat: Stats.ATK, value: SubStatValues[Stats.ATK][5].high * 2 },
      { stat: Stats.ATK_P, value: SubStatValues[Stats.ATK_P][5].high * 3 },
      { stat: Stats.SPD, value: SubStatValues[Stats.SPD][5].high * 2 },
    ]
    const scoreWith = (customWeights: SimulationMetadata['prefilterWeights']) => {
      const [weights] = resolvePreFilterWeightSets(metadata({ supportSimulation: sim(customWeights) }), CHARACTER_STATS)
      return computePreFilterSubstatScore(substats, weights)
    }

    expect(scoreWith({ [Stats.ATK]: 1, [Stats.ATK_P]: 1, [Stats.SPD]: 1 })).toEqual(scoreWith({ [Stats.ATK_P]: 1 }))
  })
})
