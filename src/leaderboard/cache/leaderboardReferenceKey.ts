import { sha256Hex } from 'leaderboard/shared/nodeFacade'
import type { BenchmarkSimulationOrchestrator } from 'lib/simulations/orchestrator/benchmarkSimulationOrchestrator'
import { sortKeys } from 'lib/utils/objectUtils'

export type LeaderboardReferenceScores = {
  benchmarkSimScore: number,
  // The raw search result, before the per-build score clamps it.
  perfectionSimScore: number,
}

export type LeaderboardReferenceCacheAccess = {
  get(key: string): LeaderboardReferenceScores | undefined,
  set(key: string, value: LeaderboardReferenceScores): void,
}

/**
 * Only valid after the complete leaderboard prepareOrchestrator path, and only
 * within one run: code, data and versions are fixed by the per-run database.
 */
export function buildLeaderboardReferenceKey(prepared: BenchmarkSimulationOrchestrator): string {
  if (!prepared.poolComboStates) throw new Error('Reference cache requires prepared set-pool state')
  // Original relics are replaced by generated reference builds. Their relevant
  // effects survive in the set pool, flags, and exact basic/combat speed targets.
  // Context and pool zero-main results are derived from these fields.
  return sha256Hex(exactStableJson({
    configType: prepared.configType,
    form: prepared.form,
    metadata: prepared.metadata,
    flags: prepared.flags,
    simSets: prepared.simSets,
    candidateSetPool: prepared.candidateSetPool,
    benchmarkCombatSpdTarget: prepared.benchmarkCombatSpdTarget,
    poolComboStates: prepared.poolComboStates.map((state) => ({
      sets: state.sets,
      combatSpdTarget: state.combatSpdTarget,
      basicSpdTarget: state.basicSpdTarget,
      flags: state.flags,
    })),
  }))
}

// Plain JSON writes NaN and ±Infinity as null and -0 as 0. Tag them so distinct
// inputs can never share a key. The NUL prefix cannot occur in game data strings.
function exactStableJson(value: unknown): string {
  return JSON.stringify(sortKeys(value), (_key, item: unknown) => {
    if (typeof item !== 'number' || (Number.isFinite(item) && !Object.is(item, -0))) return item
    return `\0number:${Object.is(item, -0) ? '-0' : String(item)}`
  })
}
