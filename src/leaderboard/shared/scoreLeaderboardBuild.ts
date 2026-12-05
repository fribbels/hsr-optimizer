import type { LeaderboardReferenceCache } from 'leaderboard/cache/leaderboardReferenceCache'
import { buildLeaderboardReferenceKey } from 'leaderboard/cache/leaderboardReferenceKey'
import { isFiniteNumber } from 'leaderboard/shared/typeGuards'
import type { LeaderboardMetrics } from 'leaderboard/shared/types'
import type { PreviewRelics } from 'lib/characterPreview/characterPreviewController'
import type { SimulationFlags } from 'lib/scoring/simScoringUtils'
import type { BenchmarkSimulationOrchestrator } from 'lib/simulations/orchestrator/benchmarkSimulationOrchestrator'
import {
  executeOrchestrator,
  type ExecuteOrchestratorOptions,
  prepareOrchestrator,
} from 'lib/simulations/orchestrator/runDpsScoreBenchmarkOrchestrator'
import type { ComputeOptimalSimulationSearchRunner } from 'lib/worker/computeOptimalSimulationWorkerRunner'
import type {
  ScoringConfig,
  ScoringConfigType,
  ShowcaseTemporaryOptions,
  SimulationMetadata,
} from 'types/metadata'
import type { BasicForm } from 'types/optimizer'

export type LeaderboardBuildScore = {
  percent: number,
  originalSimScore: number,
  baselineSimScore: number,
  benchmarkSimScore: number,
  maximumSimScore: number,
  originalSpd: number,
  spdBenchmark: number | undefined,
  simulationFlags: SimulationFlags,
}

export async function scoreLeaderboardBuild(input: {
  character: { form: BasicForm },
  configType: ScoringConfigType,
  simulationMetadata: SimulationMetadata,
  singleRelicByPart: PreviewRelics,
  showcaseTemporaryOptions: ShowcaseTemporaryOptions,
  searchRunner?: ComputeOptimalSimulationSearchRunner,
  scoreOnly?: boolean,
  referenceCache?: LeaderboardReferenceCache,
  metrics?: LeaderboardMetrics,
}): Promise<LeaderboardBuildScore | null> {
  const config: ScoringConfig = {
    configType: input.configType,
    simulation: input.simulationMetadata,
  }

  const orchestrator = prepareOrchestrator(
    input.character,
    config,
    input.singleRelicByPart,
    input.showcaseTemporaryOptions,
  )

  const executeOptions: ExecuteOrchestratorOptions = {
    searchRunner: input.searchRunner,
    scoreOnly: input.scoreOnly,
  }
  // The cache stores scores only. Full results also need the winning builds, so they always search.
  if (input.scoreOnly && input.referenceCache) {
    await executeWithReferenceCache(orchestrator, executeOptions, input.referenceCache, input.metrics)
  } else {
    await executeOrchestrator(orchestrator, executeOptions)
  }

  const percent = orchestrator.percent!
  const originalSpd = orchestrator.originalSpd!
  const originalSimScore = orchestrator.originalSimResult!.simScore
  const baselineSimScore = orchestrator.benchmarkBaselineScore!
  const benchmarkSimScore = orchestrator.benchmarkSimScore!
  const perfectionSimScore = orchestrator.perfectionSimScore!

  return {
    percent,
    originalSimScore,
    baselineSimScore,
    benchmarkSimScore,
    maximumSimScore: Math.max(perfectionSimScore, benchmarkSimScore),
    originalSpd,
    spdBenchmark: orchestrator.spdBenchmark,
    simulationFlags: { ...orchestrator.flags },
  }
}

async function executeWithReferenceCache(
  orchestrator: BenchmarkSimulationOrchestrator,
  options: ExecuteOrchestratorOptions,
  referenceCache: LeaderboardReferenceCache,
  metrics: LeaderboardMetrics | undefined,
): Promise<void> {
  const keyStart = performance.now()
  const key = buildLeaderboardReferenceKey(orchestrator)
  metrics?.timing('referenceCache.key', performance.now() - keyStart)

  const getStart = performance.now()
  const cached = referenceCache.get(key)
  metrics?.timing('referenceCache.get', performance.now() - getStart)
  if (cached) {
    metrics?.increment('referenceCache.hit')
    orchestrator.benchmarkSimScore = cached.benchmarkSimScore
    orchestrator.perfectionSimScore = cached.perfectionSimScore
    orchestrator.calculateScores()
    return
  }

  metrics?.increment('referenceCache.miss')
  const searchStart = performance.now()
  await executeOrchestrator(orchestrator, options)
  metrics?.timing('referenceCache.search', performance.now() - searchStart)

  const benchmarkSimScore = orchestrator.benchmarkSimScore
  const perfectionSimScore = orchestrator.perfectionSimScore
  // Non-finite scores still go into this build's result, where the scorer handles
  // them as usual, but they are never cached.
  if (!isFiniteNumber(benchmarkSimScore) || !isFiniteNumber(perfectionSimScore)) return
  const setStart = performance.now()
  referenceCache.set(key, { benchmarkSimScore, perfectionSimScore })
  metrics?.timing('referenceCache.set', performance.now() - setStart)
}
