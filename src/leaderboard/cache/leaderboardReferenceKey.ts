import { sha256Hex } from 'leaderboard/shared/nodeFacade'
import type { BenchmarkSimulationOrchestrator } from 'lib/simulations/orchestrator/benchmarkSimulationOrchestrator'
import { sortKeys } from 'lib/utils/objectUtils'

export type LeaderboardReferenceScores = {
  benchmarkSimScore: number,
  // The raw search result, before the per-build score clamps it.
  perfectionSimScore: number,
}

/**
 * Identifies the inputs that decide a build's benchmark and perfection scores, so
 * builds with the same inputs can share them. Call it on a fully prepared orchestrator.
 * Keys are only comparable within one run, since code and game data can change between runs.
 */
export function buildLeaderboardReferenceKey(prepared: BenchmarkSimulationOrchestrator): string {
  if (!prepared.poolComboStates) throw new Error('Reference cache requires prepared set-pool state')
  // The searches never see the build's own relics. They only see what the relics
  // imply: the candidate sets, flags and speed targets below. Everything else the
  // searches use is derived from these fields.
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

// Like stable JSON, but keeps NaN, ±Infinity and -0 distinct, which plain JSON
// writes as null or 0. The NUL prefix can't appear in game data strings.
function exactStableJson(value: unknown): string {
  return JSON.stringify(sortKeys(value), (_key, item: unknown) => {
    if (typeof item !== 'number' || (Number.isFinite(item) && !Object.is(item, -0))) return item
    return `\0number:${Object.is(item, -0) ? '-0' : String(item)}`
  })
}
