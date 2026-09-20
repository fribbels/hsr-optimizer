// @vitest-environment node
import {
  createLeaderboardReferenceCacheRun,
  LeaderboardReferenceCache,
  type LeaderboardReferenceCacheRun,
} from 'leaderboard/cache/leaderboardReferenceCache'
import {
  createNodeWorker,
  cwd,
  dirnamePath,
  fileExists,
  removeDirectory,
  resolvePath,
  tmpDir,
} from 'leaderboard/shared/nodeFacade'
import { build } from 'vite'
import {
  afterEach,
  describe,
  expect,
  test,
} from 'vitest'

const caches: LeaderboardReferenceCache[] = []
const runs: LeaderboardReferenceCacheRun[] = []
const directories: string[] = []

function temporaryDirectory(): string {
  const directory = resolvePath(tmpDir(), `reference-cache-test-${Date.now()}-${Math.random().toString(36).slice(2)}`)
  directories.push(directory)
  return directory
}

function createRun(): LeaderboardReferenceCacheRun {
  const run = createLeaderboardReferenceCacheRun(temporaryDirectory())
  runs.push(run)
  return run
}

function createCache(dbPath = ':memory:'): LeaderboardReferenceCache {
  const cache = new LeaderboardReferenceCache(dbPath)
  caches.push(cache)
  return cache
}

afterEach(() => {
  for (const cache of caches) cache.close()
  caches.length = 0
  for (const run of runs) run.remove()
  runs.length = 0
  for (const directory of directories) removeDirectory(directory)
  directories.length = 0
})

describe('LeaderboardReferenceCache', () => {
  test('persists exact finite scalar pairs, including unclamped negatives and signed zero', () => {
    const { dbPath } = createRun()
    const cache = createCache(dbPath)
    const expected = { benchmarkSimScore: -123.45678901234567, perfectionSimScore: -0 }
    cache.set('a', expected)
    cache.close()
    expect(createCache(dbPath).get('a')).toEqual(expected)
  })

  test('each run gets a separate database that is deleted with the run', () => {
    const parent = temporaryDirectory()
    const first = createLeaderboardReferenceCacheRun(parent)
    const second = createLeaderboardReferenceCacheRun(parent)
    runs.push(first, second)
    expect(first.dbPath).not.toBe(second.dbPath)

    const value = { benchmarkSimScore: 100, perfectionSimScore: 200 }
    const firstCache = createCache(first.dbPath)
    firstCache.set('same-key', value)
    expect(createCache(second.dbPath).get('same-key')).toBeUndefined()

    firstCache.close()
    first.remove()
    expect(fileExists(dirnamePath(first.dbPath))).toBe(false)
    expect(fileExists(second.dbPath)).toBe(true)
  })

  test('publishes writes immediately across twelve independent connections', () => {
    const { dbPath } = createRun()
    const connections = Array.from({ length: 12 }, () => createCache(dbPath))
    for (let i = 0; i < connections.length; i++) {
      const value = { benchmarkSimScore: i, perfectionSimScore: i + 0.3 }
      connections[i].set('shared-key', value)
      for (const reader of connections) expect(reader.get('shared-key')).toEqual(value)
    }
  })

  test('twelve worker threads write concurrently to one run database', async () => {
    const bundleDirectory = temporaryDirectory()
    await build({
      configFile: false,
      logLevel: 'silent',
      resolve: { tsconfigPaths: true },
      build: {
        ssr: resolvePath(cwd(), 'src/leaderboard/cache/leaderboardReferenceCache.ts'),
        outDir: bundleDirectory,
        emptyOutDir: false,
        minify: false,
        rolldownOptions: { output: { entryFileNames: 'cache.mjs' } },
      },
    })
    const bundlePath = resolvePath(bundleDirectory, 'cache.mjs')
    const { dbPath } = createRun()
    const workers = []
    const readiness: Promise<void>[] = []
    const completion: Promise<void>[] = []
    try {
      for (let index = 0; index < 12; index++) {
        const source = `
          import { parentPort } from 'node:worker_threads'
          import { pathToFileURL } from 'node:url'
          const { LeaderboardReferenceCache } = await import(pathToFileURL(${JSON.stringify(bundlePath)}))
          parentPort.once('message', () => {
            const cache = new LeaderboardReferenceCache(${JSON.stringify(dbPath)})
            try {
              for (let row = 0; row < 50; row++) {
                cache.set(${index} + ':' + row, { benchmarkSimScore: row, perfectionSimScore: row + 0.3 })
                cache.set('shared', { benchmarkSimScore: 100, perfectionSimScore: 200 })
              }
            } finally { cache.close() }
            parentPort.postMessage('done')
            parentPort.close()
          })
          parentPort.postMessage('ready')
        `
        const worker = createNodeWorker(new URL(`data:text/javascript,${encodeURIComponent(source)}`))
        workers.push(worker)
        readiness.push(
          new Promise<void>((resolve, reject) => {
            worker.on<string>('message', (message) => {
              if (message === 'ready') resolve()
            })
            worker.on('error', reject)
          }),
        )
        completion.push(
          new Promise<void>((resolve, reject) => {
            worker.on<string>('message', (message) => {
              if (message === 'done') resolve()
            })
            worker.on('error', reject)
            worker.on('exit', (code) => {
              if (code !== 0) reject(new Error(`Cache worker exited ${code}`))
            })
          }),
        )
      }
      await Promise.all(readiness)
      for (const worker of workers) worker.postMessage('start')
      await Promise.all(completion)
      const reader = createCache(dbPath)
      for (let index = 0; index < 12; index++) {
        for (let row = 0; row < 50; row++) {
          expect(reader.get(`${index}:${row}`)).toEqual({ benchmarkSimScore: row, perfectionSimScore: row + 0.3 })
        }
      }
      expect(reader.get('shared')).toEqual({ benchmarkSimScore: 100, perfectionSimScore: 200 })
    } finally {
      await Promise.all(workers.map((worker) => worker.terminate()))
    }
  }, 30_000)

  test.each([NaN, Infinity, -Infinity])('rejects nonfinite input %s without overwriting a good pair', (invalid) => {
    const cache = createCache()
    const good = { benchmarkSimScore: 0, perfectionSimScore: -1 }
    cache.set('key', good)
    expect(() => cache.set('key', { ...good, benchmarkSimScore: invalid })).toThrow('finite')
    expect(() => cache.set('key', { ...good, perfectionSimScore: invalid })).toThrow('finite')
    expect(cache.get('key')).toEqual(good)
    expect(cache.stats().writes).toBe(1)
  })

  test('returns independent objects and counter snapshots', () => {
    const cache = createCache()
    const input = { benchmarkSimScore: 100, perfectionSimScore: 200 }
    cache.set('key', input)
    input.benchmarkSimScore = 1
    const first = cache.get('key')!
    first.perfectionSimScore = 1
    const stats = cache.stats()
    stats.hits = 0
    expect(cache.get('key')).toEqual({ benchmarkSimScore: 100, perfectionSimScore: 200 })
    expect(cache.get('missing')).toBeUndefined()
    expect(cache.stats()).toEqual({ hits: 2, misses: 1, writes: 1 })
  })

  test('closes idempotently', () => {
    const cache = createCache()
    cache.close()
    expect(() => cache.close()).not.toThrow()
    expect(() => cache.get('key')).toThrow()
  })
})
