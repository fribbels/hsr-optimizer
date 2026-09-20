import type {
  LeaderboardReferenceCacheAccess,
  LeaderboardReferenceScores,
} from 'leaderboard/cache/leaderboardReferenceKey'
import {
  cwd,
  ensureDirectory,
  joinPath,
  openSqliteDatabase,
  randomUuid,
  removeDirectory,
  resolvePath,
  type SqliteDatabase,
  type SqliteStatement,
} from 'leaderboard/shared/nodeFacade'

export const REFERENCE_CACHE_TABLE = 'leaderboard_reference_cache'

export type LeaderboardReferenceCacheStats = {
  hits: number,
  misses: number,
  writes: number,
}

export type LeaderboardReferenceCacheRun = {
  dbPath: string,
  remove(): void,
}

/**
 * References are only valid for the code, data and versions of the run that
 * computed them, so each run gets its own database and deletes it afterwards.
 * The unique directory also keeps concurrent beta/main runs apart.
 */
export function createLeaderboardReferenceCacheRun(parentDirectory: string): LeaderboardReferenceCacheRun {
  const directory = resolvePath(cwd(), parentDirectory, `run-${randomUuid()}`)
  ensureDirectory(directory)
  const dbPath = joinPath(directory, 'references.sqlite')
  // Set WAL before any worker connects: concurrent journal-mode transitions can
  // fail with SQLITE_BUSY immediately, even with a busy timeout.
  const db = openSqliteDatabase(dbPath)
  try {
    db.exec('PRAGMA journal_mode = WAL')
    createTable(db)
  } finally {
    db.close()
  }
  return {
    dbPath,
    remove() {
      try {
        removeDirectory(directory)
      } catch (error) {
        // A leftover uniquely named run directory is never read again.
        console.warn(`Failed to remove reference cache ${directory}:`, error)
      }
    },
  }
}

export class LeaderboardReferenceCache implements LeaderboardReferenceCacheAccess {
  private readonly db: SqliteDatabase
  private readonly select: SqliteStatement<{ value: string }>
  private readonly insert: SqliteStatement
  private closed = false
  private readonly counters: LeaderboardReferenceCacheStats = {
    hits: 0,
    misses: 0,
    writes: 0,
  }

  constructor(dbPath: string) {
    this.db = openSqliteDatabase(dbPath)
    try {
      this.db.exec('PRAGMA busy_timeout = 30000')
      this.db.exec('PRAGMA synchronous = NORMAL')
      createTable(this.db)
      this.select = this.db.prepare(`SELECT value FROM ${REFERENCE_CACHE_TABLE} WHERE key = ?`)
      this.insert = this.db.prepare(`
        INSERT INTO ${REFERENCE_CACHE_TABLE} (key, value) VALUES (?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
      `)
    } catch (error) {
      this.db.close()
      throw error
    }
  }

  get(key: string): LeaderboardReferenceScores | undefined {
    const row = this.select.get(key)
    const value = row ? parseValue(row.value) : undefined
    if (value) {
      this.counters.hits++
    } else {
      this.counters.misses++
    }
    return value
  }

  set(key: string, value: LeaderboardReferenceScores): void {
    if (!Number.isFinite(value.benchmarkSimScore) || !Number.isFinite(value.perfectionSimScore)) {
      throw new Error('Reference cache values must be finite')
    }
    // One row holds both references, so readers never see half a pair. The
    // write commits immediately and is visible to the other workers.
    const json = JSON.stringify({
      benchmarkSimScore: encodeScore(value.benchmarkSimScore),
      perfectionSimScore: encodeScore(value.perfectionSimScore),
    })
    this.insert.run(key, json)
    this.counters.writes++
  }

  stats(): LeaderboardReferenceCacheStats {
    return { ...this.counters }
  }

  close(): void {
    if (this.closed) return
    this.db.close()
    this.closed = true
  }
}

function createTable(db: SqliteDatabase): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ${REFERENCE_CACHE_TABLE} (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    )
  `)
}

function parseValue(json: string): LeaderboardReferenceScores | undefined {
  const pair = JSON.parse(json) as { benchmarkSimScore?: unknown, perfectionSimScore?: unknown }
  const benchmarkSimScore = decodeScore(pair.benchmarkSimScore)
  const perfectionSimScore = decodeScore(pair.perfectionSimScore)
  if (benchmarkSimScore == null || perfectionSimScore == null) return undefined
  return { benchmarkSimScore, perfectionSimScore }
}

// JSON drops the sign of zero, so encode -0 explicitly.
function encodeScore(value: number): number | string {
  return Object.is(value, -0) ? '-0' : value
}

function decodeScore(value: unknown): number | undefined {
  if (value === '-0') return -0
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}
