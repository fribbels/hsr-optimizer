// @vitest-environment jsdom
import { LeaderboardReferenceCache } from 'leaderboard/cache/leaderboardReferenceCache'
import { buildLeaderboardReferenceKey } from 'leaderboard/cache/leaderboardReferenceKey'
import {
  type EligibleConverted,
  isEligibleRaw,
} from 'leaderboard/ingest/eligibility'
import { createLeaderboardSearchRunner } from 'leaderboard/scoring/searchRunner'
import { createLeaderboardMetrics } from 'leaderboard/shared/metrics'
import { gunzipBase64Text } from 'leaderboard/shared/nodeFacade'
import {
  expandProfile,
  type MinifiedProfile,
} from 'leaderboard/shared/profileCompression'
import { scoreLeaderboardBuild } from 'leaderboard/shared/scoreLeaderboardBuild'
import { compressedProfileSampleBase64 } from 'leaderboard/tests/leaderboardProfileSample'
import { Stats } from 'lib/constants/constants'
import { CharacterConverter } from 'lib/importer/characterConverter'
import { BenchmarkSimulationOrchestrator } from 'lib/simulations/orchestrator/benchmarkSimulationOrchestrator'
import { prepareOrchestrator } from 'lib/simulations/orchestrator/runDpsScoreBenchmarkOrchestrator'
import { getGameMetadata } from 'lib/state/gameMetadata'
import { Metadata } from 'lib/state/metadataInitializer'
import { clone } from 'lib/utils/objectUtils'
import {
  type ComputeOptimalSimulationWorkerInput,
  runComputeOptimalSimulationInline,
} from 'lib/worker/computeOptimalSimulationWorkerRunner'
import { ScoringConfigType } from 'types/metadata'
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest'

Metadata.initialize()

const caches: LeaderboardReferenceCache[] = []

function fixture() {
  const profile: MinifiedProfile = JSON.parse(gunzipBase64Text(compressedProfileSampleBase64))
  const raw = expandProfile(profile).find((character) => String(character.avatarId) === '1401')!
  if (!raw || !isEligibleRaw(raw)) throw new Error('Reference scoring fixture must be leaderboard eligible')
  const character = CharacterConverter.convert(raw) as EligibleConverted
  return {
    character,
    configType: ScoringConfigType.DPS,
    simulationMetadata: clone(getGameMetadata().characters['1401'].scoringMetadata.simulation!),
    singleRelicByPart: character.equipped,
    showcaseTemporaryOptions: {},
    scoreOnly: true,
  }
}

function createCache() {
  const cache = new LeaderboardReferenceCache(':memory:')
  caches.push(cache)
  return cache
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  for (const cache of caches) cache.close()
  caches.length = 0
})

describe('leaderboard reference scoring integration', () => {
  test('real searches and cache hits agree, while different original relic damage is recalculated', async () => {
    const input = fixture()
    const referenceCache = createCache()
    const dispatch = vi.fn(async (workerInput: ComputeOptimalSimulationWorkerInput) => runComputeOptimalSimulationInline(workerInput))
    const searchRunner = vi.fn(createLeaderboardSearchRunner({ metrics: createLeaderboardMetrics(), dispatch }))
    const stringify = vi.spyOn(JSON, 'stringify')
    const fresh = await scoreLeaderboardBuild({ ...input, referenceCache, searchRunner })
    expect(fresh!.originalSimScore).toBeGreaterThan(0)
    expect(searchRunner.mock.calls.length).toBeGreaterThan(1)

    const sourceContext = searchRunner.mock.calls[0][0].context
    const contextSerializations = stringify.mock.calls.filter(([value]) => value === sourceContext).length
    stringify.mockRestore()
    expect(searchRunner.mock.calls.every(([workerInput]) => workerInput.context === sourceContext)).toBe(true)
    expect(contextSerializations).toBe(1)

    const dispatchedActions = dispatch.mock.calls.map(([workerInput]) => workerInput.context.rotationActions)
    expect(new Set(dispatchedActions).size).toBe(searchRunner.mock.calls.length)
    expect(dispatchedActions).not.toContain(sourceContext.rotationActions)

    searchRunner.mockClear()
    const hit = await scoreLeaderboardBuild({ ...fixture(), referenceCache, searchRunner })
    expect(hit).toEqual(fresh)
    expect(searchRunner).not.toHaveBeenCalled()

    const changed = fixture()
    const offensiveSubstat = Object.values(changed.singleRelicByPart)
      .flatMap((relic) => relic?.substats ?? [])
      .find((substat) => substat.stat === Stats.CD)!
    offensiveSubstat.value += 0.0648
    const changedHit = await scoreLeaderboardBuild({ ...changed, referenceCache, searchRunner })
    expect(searchRunner).not.toHaveBeenCalled()
    expect(changedHit!.originalSimScore).not.toBe(fresh!.originalSimScore)
    expect(changedHit!.percent).not.toBe(fresh!.percent)
    expect(changedHit!.benchmarkSimScore).toBe(fresh!.benchmarkSimScore)
    expect(changedHit!.maximumSimScore).toBe(fresh!.maximumSimScore)

    vi.stubGlobal('SEQUENTIAL_BENCHMARKS', true)
    const independentlyScored = await scoreLeaderboardBuild(changed)
    expect(changedHit).toEqual(independentlyScored)

    // Full results require materialized search winners, so scalar hits must not
    // short-circuit the full-result orchestrator even when its key is warm.
    searchRunner.mockClear()
    const get = vi.spyOn(referenceCache, 'get')
    const set = vi.spyOn(referenceCache, 'set')
    const full = await scoreLeaderboardBuild({ ...fixture(), referenceCache, searchRunner, scoreOnly: false })
    expect(full).toEqual(fresh)
    expect(searchRunner).toHaveBeenCalled()
    expect(get).not.toHaveBeenCalled()
    expect(set).not.toHaveBeenCalled()
  }, 60_000)

  test('distinguishes non-finite and signed-zero key inputs that plain JSON would merge', () => {
    const input = fixture()
    const orchestrator = prepareOrchestrator(
      input.character,
      { configType: input.configType, simulation: input.simulationMetadata },
      input.singleRelicByPart,
      input.showcaseTemporaryOptions,
    )
    const keys = [NaN, Infinity, -Infinity, 0, -0].map((target) => {
      orchestrator.benchmarkCombatSpdTarget = target
      return buildLeaderboardReferenceKey(orchestrator)
    })
    expect(new Set(keys).size).toBe(keys.length)
  })

  test('preserves raw perfection references below benchmark and applies the ordinary output clamp', async () => {
    const referenceCache = createCache()
    const set = vi.spyOn(referenceCache, 'set')
    vi.spyOn(BenchmarkSimulationOrchestrator.prototype, 'calculateBenchmark')
      .mockImplementation(async function(this: BenchmarkSimulationOrchestrator) {
        this.benchmarkSimScore = 200
      })
    vi.spyOn(BenchmarkSimulationOrchestrator.prototype, 'calculatePerfection')
      .mockImplementation(async function(this: BenchmarkSimulationOrchestrator) {
        this.perfectionSimScore = 100
      })
    const miss = await scoreLeaderboardBuild({ ...fixture(), referenceCache })
    const hit = await scoreLeaderboardBuild({ ...fixture(), referenceCache })
    expect(set.mock.calls[0][1]).toEqual({ benchmarkSimScore: 200, perfectionSimScore: 100 })
    expect(miss!.maximumSimScore).toBe(200)
    expect(hit).toEqual(miss)
  })

  test('scores a non-finite reference pair normally without caching it', async () => {
    const referenceCache = createCache()
    const set = vi.spyOn(referenceCache, 'set')
    const benchmark = vi.spyOn(BenchmarkSimulationOrchestrator.prototype, 'calculateBenchmark')
      .mockImplementation(async function(this: BenchmarkSimulationOrchestrator) {
        this.benchmarkSimScore = 100
      })
    vi.spyOn(BenchmarkSimulationOrchestrator.prototype, 'calculatePerfection')
      .mockImplementation(async function(this: BenchmarkSimulationOrchestrator) {
        this.perfectionSimScore = NaN
      })
    const uncached = await scoreLeaderboardBuild({ ...fixture() })
    const first = await scoreLeaderboardBuild({ ...fixture(), referenceCache })
    const second = await scoreLeaderboardBuild({ ...fixture(), referenceCache })
    expect(first).toEqual(uncached)
    expect(second).toEqual(uncached)
    expect(benchmark).toHaveBeenCalledTimes(3)
    expect(set).not.toHaveBeenCalled()
  })
})
