import type { LeaderboardMetrics } from 'leaderboard/shared/types'
import type {
  ComputeOptimalSimulationSearchRunner,
  ComputeOptimalSimulationWorkerInput,
} from 'lib/worker/computeOptimalSimulationWorkerRunner'
import type { OptimizerContext } from 'types/optimizer'

export function createLeaderboardSearchRunner(input: {
  metrics: LeaderboardMetrics,
  dispatch: ComputeOptimalSimulationSearchRunner,
}): ComputeOptimalSimulationSearchRunner {
  const { metrics, dispatch } = input
  // Benchmark and perfection must leave the shared source context unchanged.
  const serializedContexts = new WeakMap<OptimizerContext, string>()

  const searchRunner: ComputeOptimalSimulationSearchRunner = async (workerInput, context) => {
    const startMs = performance.now()
    const sourceContext = workerInput.context
    let serializedContext = serializedContexts.get(sourceContext)
    if (serializedContext === undefined) {
      serializedContext = JSON.stringify(sourceContext)
      serializedContexts.set(sourceContext, serializedContext)
    }

    const dispatchInput: ComputeOptimalSimulationWorkerInput = {
      ...workerInput,
      // Each search initializes its context and conditionals in place.
      context: JSON.parse(serializedContext) as OptimizerContext,
      inputMinSubstatRollCounts: { ...workerInput.inputMinSubstatRollCounts },
      inputMaxSubstatRollCounts: { ...workerInput.inputMaxSubstatRollCounts },
      scoringParams: { ...workerInput.scoringParams },
    }

    const result = await dispatch(dispatchInput, context)
    if (result.simulation == null) {
      throw new Error(`Leaderboard search returned no simulation for ${context.phase}`)
    }

    metrics.timing('leaderboardSearch.dispatch', performance.now() - startMs, { phase: context.phase })
    return result
  }

  return searchRunner
}
