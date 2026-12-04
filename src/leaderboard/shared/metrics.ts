import { memoryUsageBytes } from 'leaderboard/shared/nodeFacade'
import type {
  LeaderboardBuildScoreCacheStats,
  LeaderboardMetrics,
  LeaderboardMetricsSnapshot,
} from 'leaderboard/shared/types'

const BYTES_PER_MB = 1024 * 1024

export function logPhaseMemory(phase: string): void {
  const { rss, heapUsed, arrayBuffers } = memoryUsageBytes()
  const mb = (bytes: number) => (bytes / BYTES_PER_MB).toFixed(0)
  console.log(`[mem] after ${phase}: rss ${mb(rss)}MB, heap ${mb(heapUsed)}MB, arrayBuffers ${mb(arrayBuffers)}MB`)
}

function buildTaggedKey(name: string, tags?: Record<string, string>): string {
  if (!tags || Object.keys(tags).length === 0) return name
  const tagStr = Object.keys(tags).sort().map((k) => `${k}=${tags[k]}`).join(',')
  return `${name}:${tagStr}`
}

type TimingAggregate = { count: number, totalMs: number }

export function emptyMetricsSnapshot(): LeaderboardMetricsSnapshot {
  return {
    counters: {},
    gauges: {},
    timings: {},
  }
}

export function emptyBuildScoreCacheStats(): LeaderboardBuildScoreCacheStats {
  return {
    l1Hits: 0,
    sqliteHits: 0,
    misses: 0,
    writes: 0,
    corruptRowsDeleted: 0,
    flushes: 0,
    flushedRows: 0,
    flushMs: 0,
    maxFlushMs: 0,
    flushRetries: 0,
  }
}

export function sumBuildScoreCacheStats(stats: LeaderboardBuildScoreCacheStats[]): LeaderboardBuildScoreCacheStats {
  return stats.reduce<LeaderboardBuildScoreCacheStats>((sum, stat) => ({
    l1Hits: sum.l1Hits + stat.l1Hits,
    sqliteHits: sum.sqliteHits + stat.sqliteHits,
    misses: sum.misses + stat.misses,
    writes: sum.writes + stat.writes,
    corruptRowsDeleted: sum.corruptRowsDeleted + stat.corruptRowsDeleted,
    flushes: sum.flushes + stat.flushes,
    flushedRows: sum.flushedRows + stat.flushedRows,
    flushMs: sum.flushMs + stat.flushMs,
    maxFlushMs: Math.max(sum.maxFlushMs, stat.maxFlushMs),
    flushRetries: sum.flushRetries + stat.flushRetries,
  }), emptyBuildScoreCacheStats())
}

export function sumMetricSnapshots(snapshots: LeaderboardMetricsSnapshot[]): LeaderboardMetricsSnapshot {
  const result = emptyMetricsSnapshot()
  for (const snapshot of snapshots) {
    for (const [key, value] of Object.entries(snapshot.counters)) {
      result.counters[key] = (result.counters[key] ?? 0) + value
    }
    for (const [key, value] of Object.entries(snapshot.gauges)) {
      result.gauges[key] = value
    }
    for (const [key, value] of Object.entries(snapshot.timings)) {
      const current = result.timings[key] ?? { count: 0, totalMs: 0, avgMs: 0 }
      current.count += value.count
      current.totalMs += value.totalMs
      current.avgMs = current.totalMs / current.count
      result.timings[key] = current
    }
  }
  return result
}

// ---------------------------------------------------------------------------
// Progress tracking
// ---------------------------------------------------------------------------

export class ScoringProgressTracker {
  completedCharacters = 0
  candidatesScored = 0
  candidatesSaved = 0
  convergedCount = 0
  private readonly startMs = performance.now()

  constructor(
    readonly totalCharacters: number,
    readonly totalCandidates: number,
  ) {}

  onCharacterComplete(scored: number, total: number, converged: boolean): void {
    this.completedCharacters++
    this.candidatesScored += scored
    this.candidatesSaved += total - scored
    if (converged) this.convergedCount++
    const elapsedS = ((performance.now() - this.startMs) / 1000).toFixed(0)
    const pct = this.totalCandidates > 0
      ? Math.round(100 * this.candidatesScored / this.totalCandidates)
      : 0
    console.log(
      `--- [${this.completedCharacters}/${this.totalCharacters} characters] `
        + `${this.candidatesScored} scored, ${this.candidatesSaved} saved `
        + `(${pct}% of ${this.totalCandidates}) `
        + `${this.convergedCount} converged, ${elapsedS}s`,
    )
  }
}

export class BatchCacheTracker {
  completedRuns = 0
  cacheHits = 0
  cacheMisses = 0

  constructor(
    private readonly label: string,
    private readonly totalProfiles: number,
  ) {}

  onProfileComplete(profileIndex: number, scoringRuns: number, stats: LeaderboardBuildScoreCacheStats): void {
    this.completedRuns += scoringRuns
    this.cacheHits += stats.l1Hits + stats.sqliteHits
    this.cacheMisses += stats.misses
    const cacheTotal = this.cacheHits + this.cacheMisses
    const hitRate = cacheTotal > 0 ? `${(100 * this.cacheHits / cacheTotal).toFixed(1)}%` : '-'
    const prefix = this.label ? `[${this.label}] ` : ''
    console.log(
      `${prefix}[${this.completedRuns} runs] [${profileIndex + 1}/${this.totalProfiles} profiles] [cache: ${hitRate} hit, ${this.cacheHits}/${cacheTotal}]`,
    )
  }
}

export function createLeaderboardMetrics(): LeaderboardMetrics {
  const counters = new Map<string, number>()
  const timings = new Map<string, TimingAggregate>()
  const gauges = new Map<string, number>()

  return {
    increment(name: string, value = 1, tags?: Record<string, string>): void {
      const key = buildTaggedKey(name, tags)
      counters.set(key, (counters.get(key) ?? 0) + value)
    },

    timing(name: string, ms: number, tags?: Record<string, string>): void {
      const key = buildTaggedKey(name, tags)
      const agg = timings.get(key)
      if (agg) {
        agg.count++
        agg.totalMs += ms
      } else {
        timings.set(key, { count: 1, totalMs: ms })
      }
    },

    gauge(name: string, value: number, tags?: Record<string, string>): void {
      const key = buildTaggedKey(name, tags)
      gauges.set(key, value)
    },

    snapshot(): LeaderboardMetricsSnapshot {
      const counterSnapshot: Record<string, number> = {}
      for (const [key, value] of counters) {
        counterSnapshot[key] = value
      }

      const gaugeSnapshot: Record<string, number> = {}
      for (const [key, value] of gauges) {
        gaugeSnapshot[key] = value
      }

      const timingSnapshot: Record<string, { count: number, totalMs: number, avgMs: number }> = {}
      for (const [key, agg] of timings) {
        timingSnapshot[key] = { count: agg.count, totalMs: agg.totalMs, avgMs: agg.count > 0 ? agg.totalMs / agg.count : 0 }
      }

      return {
        counters: counterSnapshot,
        gauges: gaugeSnapshot,
        timings: timingSnapshot,
      }
    },
  }
}
