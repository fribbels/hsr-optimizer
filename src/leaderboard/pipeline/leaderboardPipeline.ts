import { LeaderboardBuildScoreCache } from 'leaderboard/cache/leaderboardBuildScoreCache'
import { createLeaderboardReferenceCacheRun } from 'leaderboard/cache/leaderboardReferenceCache'
import { ingestExport } from 'leaderboard/ingest/exportIngest'
import { diffProfilePayloads } from 'leaderboard/ingest/profileDiff'
import {
  assertPrivateOutputPublishable,
  buildPrivateRankedOutput,
  readPrivateRankedOutput,
  readProfilePayloadIndex,
  writePrivateRankedOutput,
} from 'leaderboard/output/privateOutput'
import {
  buildPublicOutputFromPrivate,
  parsePublicLeaderboardOutput,
  validateNoUidInPublicOutput,
  writePublicLeaderboardOutput,
} from 'leaderboard/output/publicOutput'
import {
  mergeCharacterRefresh,
  mergePublicCharacterRefresh,
  readCharacterRefreshHistory,
  REFRESH_NO_WORK,
  selectOldestCharacter,
  writeCharacterRefreshHistory,
} from 'leaderboard/pipeline/characterRefresh'
import {
  printLeaderboardResults,
  printRunSummary,
  printTopNCoverageAnalysis,
} from 'leaderboard/pipeline/leaderboardReporting'
import {
  runScoringStage,
  type RunScoringStageResult,
} from 'leaderboard/pipeline/scoringStage'
import type { LeaderboardCliOptions } from 'leaderboard/shared/cliOptions'
import {
  findLatestServerExport,
  type LeaderboardExportInput,
} from 'leaderboard/shared/exportResolution'
import { hashObject } from 'leaderboard/shared/hash'
import { logPhaseMemory } from 'leaderboard/shared/metrics'
import { readTextFile } from 'leaderboard/shared/nodeFacade'
import type {
  LeaderboardScoringProfile,
  PrivateRankedEntry,
  PrivateRankedOutput,
  ProfilePayloadIndex,
  PublicLeaderboardOutputV3,
} from 'leaderboard/shared/types'
import { readLeaderboardVersions } from 'leaderboard/shared/versioning'
import { computeTimelineUpdate } from 'leaderboard/timeline/computeTimeline'
import {
  deriveSnapshotPath,
  deriveTimelinePath,
  writeTimelineArtifacts,
} from 'leaderboard/timeline/timelineStorage'
import { getGameMetadata } from 'lib/state/gameMetadata'
import { Metadata } from 'lib/state/metadataInitializer'
import { useScoringStore } from 'lib/stores/scoring/scoringStore'
import { isCharacterLeaderboardEnabled } from 'lib/tabs/tabLeaderboard/leaderboardCharacterHelpers'
import type { CharacterId } from 'types/character'
import type { ScoringMetadataOverride } from 'types/metadata'

type PublishArtifacts = {
  privateOutput: PrivateRankedOutput,
  publicOutput: PublicLeaderboardOutputV3,
}

export async function runLeaderboardPipeline(options: LeaderboardCliOptions, workerScriptUrl: URL): Promise<void> {
  const runStartMs = performance.now()
  console.log('Initializing metadata...')
  Metadata.initialize()
  console.log('Metadata initialized')

  await withSequentialBenchmarks(async () => {
    const exportInput = options.exportPath
      ? { displayPath: options.exportPath, paths: [options.exportPath] }
      : findLatestServerExport()
    const privateOutputPath = options.privateOutputPath
    const publicOutputPath = options.publicOutputPath
    const topN = options.topN
    const topNPublic = options.topNPublic

    const versions = readLeaderboardVersions()
    const leaderboardVersionsHash = hashObject(versions)
    const globalVersion = versions.global
    assertScoringStoreClean(useScoringStore.getState().scoringMetadataOverrides)

    const refreshHistory = readCharacterRefreshHistory(options.buildScoreCacheDbPath)
    const characterRefreshVersions: Partial<Record<CharacterId, string>> = {}
    for (const [id, record] of Object.entries(refreshHistory)) {
      characterRefreshVersions[id as CharacterId] = record.cacheVersion
    }
    const runtimeConfig = {
      buildScoreCacheDbPath: options.buildScoreCacheDbPath,
      leaderboardVersionsHash,
      characterRefreshVersions,
      flushAfterProfile: Boolean(options.refreshCharacter || options.refreshOldestCharacter),
    }

    runBuildScoreCacheMaintenance({
      options,
      leaderboardVersionsHash,
    })

    const ingest = await ingestExport(exportInput, topN)
    const { payloadIndex, totalCounts, parseElapsedMs, prefilterElapsedMs } = ingest
    const parseSummary = ingest.summary
    const exportProfileCount = parseSummary.parsedProfiles
    console.log(
      `Parsed ${exportProfileCount} profiles from ${exportInput.paths.length} file(s) (${parseSummary.malformedRows} malformed, ${parseSummary.characterErrors.length} character errors) in ${
        (parseElapsedMs / 1000).toFixed(1)
      }s`,
    )
    logPhaseMemory('ingest')
    if (exportProfileCount === 0) {
      throw new Error('Parsed export contained no profiles; refusing to publish empty leaderboard')
    }

    const previousPayloadIndex = options.freshRun
      ? null
      : readProfilePayloadIndex(privateOutputPath)
    const diff = diffProfilePayloads({ previous: previousPayloadIndex, current: payloadIndex })
    console.log(`Diff: ${diff.newUids.size} new, ${diff.changedUids.size} changed, ${diff.unchangedUids.size} unchanged, ${diff.missingUids.size} missing`)

    let profiles = ingest.profiles

    const allowedCharacterIds = new Set<CharacterId>()
    for (const character of Object.values(getGameMetadata().characters)) {
      if (character.rarity !== 5) continue
      if (!isCharacterLeaderboardEnabled(character.id)) continue
      allowedCharacterIds.add(character.id)
    }

    const eligibleCharacterIds = [...allowedCharacterIds].filter((id) => ingest.eligibleCounts.has(id))
    let refreshCharacterId: CharacterId | undefined
    if (options.refreshOldestCharacter) {
      refreshCharacterId = selectOldestCharacter(eligibleCharacterIds, refreshHistory)
    } else if (options.refreshCharacter) {
      refreshCharacterId = eligibleCharacterIds.find((id) => id === options.refreshCharacter)
      if (!refreshCharacterId) {
        throw new Error(`Character ${options.refreshCharacter} has no eligible leaderboard candidates`)
      }
    }

    if (options.refreshOldestCharacter && !refreshCharacterId) {
      console.log(REFRESH_NO_WORK)
      return
    }

    let previousArtifacts: PublishArtifacts | null = null
    const refreshVersion = new Date().toISOString()
    if (refreshCharacterId) {
      previousArtifacts = readRefreshBaseline(privateOutputPath, publicOutputPath)
      profiles = filterProfilesForCharacter(profiles, refreshCharacterId)
      characterRefreshVersions[refreshCharacterId] = refreshVersion

      console.log(`Refreshing character ${refreshCharacterId}; ignoring previous cached scores for this character`)
    }

    const totalCandidates = profiles.reduce((n, p) => n + p.characters.length, 0)
    console.log(`Pre-filter: kept ${totalCandidates} candidates across ${profiles.length} profiles in ${(prefilterElapsedMs / 1000).toFixed(1)}s`)
    logPhaseMemory('prefilter')

    console.log(`Scoring ${totalCandidates} candidates across ${profiles.length} profiles`)

    const referenceCacheRun = options.referenceCacheDir
      ? createLeaderboardReferenceCacheRun(options.referenceCacheDir)
      : undefined
    let scoring: RunScoringStageResult
    try {
      scoring = await runScoringStage({
        profiles,
        versions,
        globalVersion,
        workerCount: options.workerThreads,
        runtimeConfig: { ...runtimeConfig, referenceCacheDbPath: referenceCacheRun?.dbPath },
        workerScriptUrl,
        topNPublic,
        convergence: {
          productiveScoreThreshold: options.convergeScoreThreshold,
          patience: options.convergencePatience,
        },
      })
    } finally {
      // runScoringStage has terminated every worker by now, on success or failure.
      referenceCacheRun?.remove()
    }

    printFailures(scoring)

    const generatedAt = new Date().toISOString()

    const artifacts = buildPublishArtifacts({
      entries: scoring.entries,
      versions,
      topN,
      topNPublic,
      payloadIndex,
      profileCount: exportProfileCount,
      exportInput,
      totalCounts,
      generatedAt,
      previousOutput: previousArtifacts?.privateOutput ?? null,
      previousPublicOutput: previousArtifacts?.publicOutput ?? null,
      refreshCharacterId,
    })

    const timelineResult = computeTimelineUpdate({
      privateOutput: artifacts.privateOutput,
      totalCounts,
      generatedAt,
      snapshotPath: deriveSnapshotPath(options.buildScoreCacheDbPath),
      timelinePath: deriveTimelinePath(publicOutputPath),
      // A refresh publishes the smaller of the old and new depths
      topNPublic: artifacts.publicOutput.topNPublic,
      refreshCharacterId,
      allowedCharacterIds,
    })

    writePublishArtifacts({
      privateOutputPath,
      publicOutputPath,
      artifacts,
    })

    writeTimelineArtifacts(timelineResult)
    if (refreshCharacterId) {
      refreshHistory[refreshCharacterId] = { completedAt: new Date().toISOString(), cacheVersion: refreshVersion }
      writeCharacterRefreshHistory(options.buildScoreCacheDbPath, refreshHistory)
      console.log(`Character ${refreshCharacterId} refresh complete`)
    }
    console.log(`Timeline: ${timelineResult.timeline.events.length} events, written to ${timelineResult.timelinePath}`)

    printLeaderboardResults(artifacts.privateOutput, topNPublic)
    printTopNCoverageAnalysis(artifacts.privateOutput, topNPublic)
    printRunSummary({
      entries: scoring.entries,
      failures: scoring.failures,
      buildScoreCacheStats: scoring.buildScoreCacheStats,
      exportProfileCount,
      parseSummary,
      profiles,
      totalCandidates,
      metrics: scoring.metrics,
      workerCount: options.workerThreads,
      buildScoreCacheDbPath: options.buildScoreCacheDbPath,
      freshRun: options.freshRun,
      pruneBuildScoreCache: options.pruneBuildScoreCache,
      topN,
      topNPublic,
      parseElapsedMs,
      prefilterElapsedMs,
      scoringElapsedMs: scoring.elapsedMs,
      runElapsedMs: performance.now() - runStartMs,
    })
  })
}

async function withSequentialBenchmarks<T>(run: () => Promise<T>): Promise<T> {
  const previousSequentialBenchmarks = globalThis.SEQUENTIAL_BENCHMARKS
  globalThis.SEQUENTIAL_BENCHMARKS = true
  try {
    return await run()
  } finally {
    globalThis.SEQUENTIAL_BENCHMARKS = previousSequentialBenchmarks
  }
}

function runBuildScoreCacheMaintenance(input: {
  options: LeaderboardCliOptions,
  leaderboardVersionsHash: string,
}): void {
  const { options, leaderboardVersionsHash } = input
  if (!options.freshRun && !options.pruneBuildScoreCache) return

  const cache = new LeaderboardBuildScoreCache({
    dbPath: options.buildScoreCacheDbPath,
    leaderboardVersionsHash,
  })

  if (options.freshRun) {
    const result = cache.clear()
    console.log(`Fresh run: cleared Leaderboard Build Score Cache rows: ${result.deletedRows}`)
    return
  }

  const result = cache.prune({
    leaderboardVersionsHash,
  })
  console.log(`Pruned Leaderboard Build Score Cache rows: ${result.deletedRows}`)
}

function printFailures(scoring: RunScoringStageResult): void {
  if (scoring.failures.length === 0) return

  console.log(`${scoring.failures.length} failures:`)
  for (const f of scoring.failures) {
    console.log(`  ${f.uid} / ${f.characterId}${f.configType ? ` / ${f.configType}` : ''}: ${f.error}`)
  }
}

function readRefreshBaseline(privateOutputPath: string, publicOutputPath: string): PublishArtifacts {
  const privateOutput = readPrivateRankedOutput(privateOutputPath)
  if (!privateOutput) {
    throw new Error('Run a normal leaderboard update before refreshing a character')
  }
  assertPrivateOutputPublishable(privateOutput)

  const publicOutput = parsePublicLeaderboardOutput(readTextFile(publicOutputPath))
  validateNoUidInPublicOutput(publicOutput)

  return { privateOutput, publicOutput }
}

function filterProfilesForCharacter(profiles: LeaderboardScoringProfile[], characterId: CharacterId): LeaderboardScoringProfile[] {
  const matchingProfiles: LeaderboardScoringProfile[] = []
  for (const profile of profiles) {
    const characters = profile.characters.filter((character) => String(character.unconverted.avatarId) === characterId)
    if (characters.length > 0) {
      matchingProfiles.push({ ...profile, characters })
    }
  }
  return matchingProfiles
}

function buildPublishArtifacts(input: {
  previousOutput: PrivateRankedOutput | null,
  previousPublicOutput: PublicLeaderboardOutputV3 | null,
  refreshCharacterId?: CharacterId,
  entries: PrivateRankedEntry[],
  versions: PrivateRankedOutput['versions'],
  topN: number,
  topNPublic: number,
  payloadIndex: ProfilePayloadIndex,
  profileCount: number,
  exportInput: LeaderboardExportInput,
  totalCounts: Map<string, number>,
  generatedAt: string,
}): PublishArtifacts {
  let privateOutput = buildPrivateRankedOutput({
    entries: input.entries,
    versions: input.versions,
    sourceExport: {
      path: input.exportInput.displayPath,
      profileCount: input.profileCount,
    },
    payloadIndex: input.payloadIndex,
    generatedAt: input.generatedAt,
    topN: input.topN,
    topNPublic: input.topNPublic,
  })

  assertPrivateOutputPublishable(privateOutput)

  if (input.previousOutput && input.refreshCharacterId) {
    privateOutput = mergeCharacterRefresh(input.previousOutput, privateOutput, input.refreshCharacterId)
  }

  let publicOutput = buildPublicOutputFromPrivate({
    privateOutput,
    topNPublic: input.topNPublic,
    totalCounts: input.totalCounts,
    generatedAt: input.generatedAt,
  })
  if (input.previousPublicOutput && input.refreshCharacterId) {
    publicOutput = mergePublicCharacterRefresh(input.previousPublicOutput, publicOutput, input.refreshCharacterId)
  }
  validateNoUidInPublicOutput(publicOutput)

  return {
    privateOutput,
    publicOutput,
  }
}

function writePublishArtifacts(input: {
  privateOutputPath: string,
  publicOutputPath: string,
  artifacts: PublishArtifacts,
}): void {
  writePrivateRankedOutput(input.privateOutputPath, input.artifacts.privateOutput)
  writePublicLeaderboardOutput(input.publicOutputPath, input.artifacts.publicOutput)
}

function assertScoringStoreClean(overrides: Partial<Record<CharacterId, ScoringMetadataOverride>>): void {
  const overrideIds = Object.keys(overrides)
  if (overrideIds.length > 0) {
    throw new Error(`Leaderboard scoring store has overrides for ${overrideIds.join(', ')}; refusing non-canonical run`)
  }
}
