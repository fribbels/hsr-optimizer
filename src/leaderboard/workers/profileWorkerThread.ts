import { LeaderboardBuildScoreCache } from 'leaderboard/cache/leaderboardBuildScoreCache'
import { LeaderboardReferenceCache } from 'leaderboard/cache/leaderboardReferenceCache'
import { scoreProfile } from 'leaderboard/scoring/scorer'
import { createLeaderboardSearchRunner } from 'leaderboard/scoring/searchRunner'
import { createLeaderboardMetrics } from 'leaderboard/shared/metrics'
import { getParentMessagePort } from 'leaderboard/shared/nodeFacade'
import {
  type LeaderboardBuildScoreCache as LeaderboardBuildScoreCacheContract,
  type LeaderboardBuildScoreCacheStats,
  type LeaderboardScoreWorkerRequest,
  type LeaderboardScoreWorkerResponse,
  type LeaderboardScoreWorkerRuntimeConfig,
  type LeaderboardVersionFile,
} from 'leaderboard/shared/types'
import { buildLeaderboardScoreWorkerStateKey } from 'leaderboard/workers/profileWorkerContracts'
import { Metadata } from 'lib/state/metadataInitializer'
import { defaultComputeOptimalSimulationSearchRunner } from 'lib/worker/computeOptimalSimulationWorkerRunner'

type WorkerState = {
  key: string,
  buildScoreCache: LeaderboardBuildScoreCacheContract,
  referenceCache?: LeaderboardReferenceCache,
}

const parentPort = getParentMessagePort()

if (!parentPort) {
  throw new Error('leaderboardScoreWorkerThread must be run as a worker thread')
}

Metadata.initialize()
globalThis.SEQUENTIAL_BENCHMARKS = true

let state: WorkerState | null = null

parentPort.on<LeaderboardScoreWorkerRequest>('message', async (request) => {
  const startMs = performance.now()

  try {
    const workerState = getWorkerState(request.versions, request.globalVersion, request.runtimeConfig)
    const beforeBuildScoreCacheStats = workerState.buildScoreCache.stats()
    const metrics = createLeaderboardMetrics()
    const searchRunner = createLeaderboardSearchRunner({
      metrics,
      dispatch: defaultComputeOptimalSimulationSearchRunner,
    })

    const result = await scoreProfile({
      characterRefreshVersions: request.runtimeConfig.characterRefreshVersions,
      profile: request.profile,
      versions: request.versions,
      globalVersion: request.globalVersion,
      searchRunner,
      metrics,
      buildScoreCache: workerState.buildScoreCache,
      referenceCache: workerState.referenceCache,
    })

    // Refresh success must include the last buffered scores before workers exit.
    if (request.runtimeConfig.flushAfterProfile) workerState.buildScoreCache.flush()

    const response: LeaderboardScoreWorkerResponse = {
      id: request.id,
      ok: true,
      entries: result.entries,
      failures: result.failures,
      scored: result.scored,
      failed: result.failed,
      scoringRuns: result.scoringRuns,
      buildScoreCacheStats: diffBuildScoreCacheStats(beforeBuildScoreCacheStats, workerState.buildScoreCache.stats()),
      metrics: metrics.snapshot(),
      elapsedMs: performance.now() - startMs,
    }
    parentPort.postMessage(response)
  } catch (error) {
    if (request.id == null) {
      throw error
    }
    const response: LeaderboardScoreWorkerResponse = {
      id: request.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    }
    parentPort.postMessage(response)
  }
})

function getWorkerState(
  versions: LeaderboardVersionFile,
  globalVersion: number,
  runtimeConfig: LeaderboardScoreWorkerRuntimeConfig,
): WorkerState {
  const key = buildLeaderboardScoreWorkerStateKey({ versions, globalVersion, runtimeConfig })
  if (!state || state.key !== key) {
    state?.buildScoreCache.flush()
    state?.referenceCache?.close()

    const buildScoreCache = new LeaderboardBuildScoreCache({
      dbPath: runtimeConfig.buildScoreCacheDbPath,
      leaderboardVersionsHash: runtimeConfig.leaderboardVersionsHash,
    })

    const referenceCacheDbPath = runtimeConfig.referenceCacheDbPath
    const referenceCache = referenceCacheDbPath ? new LeaderboardReferenceCache(referenceCacheDbPath) : undefined

    state = { key, buildScoreCache, referenceCache }
  }

  return state
}

function diffBuildScoreCacheStats(
  before: LeaderboardBuildScoreCacheStats,
  after: LeaderboardBuildScoreCacheStats,
): LeaderboardBuildScoreCacheStats {
  return {
    l1Hits: after.l1Hits - before.l1Hits,
    sqliteHits: after.sqliteHits - before.sqliteHits,
    misses: after.misses - before.misses,
    writes: after.writes - before.writes,
    corruptRowsDeleted: after.corruptRowsDeleted - before.corruptRowsDeleted,
    flushes: after.flushes - before.flushes,
    flushedRows: after.flushedRows - before.flushedRows,
    flushMs: after.flushMs - before.flushMs,
    // A running max, not a counter; the aggregator combines with Math.max.
    maxFlushMs: after.maxFlushMs,
    flushRetries: after.flushRetries - before.flushRetries,
  }
}
