import {
  ExportLineOutcome,
  parseExportLine,
} from 'leaderboard/ingest/exportParser'
import {
  PreFilterCollector,
  type PreFilterSurvivor,
} from 'leaderboard/ingest/preFilter'
import { extractProfileTeammateLightCones } from 'leaderboard/ingest/profileTeammateLightCones'
import type { LeaderboardExportInput } from 'leaderboard/shared/exportResolution'
import { logPhaseMemory } from 'leaderboard/shared/metrics'
import { readGzipLines } from 'leaderboard/shared/nodeFacade'
import type {
  CharacterParseError,
  ExportParseSummary,
  LeaderboardScoringProfile,
  ProfilePayloadIndex,
} from 'leaderboard/shared/types'

export type ExportIngestResult = {
  // Selected profiles in scoring order.
  profiles: LeaderboardScoringProfile[],
  payloadIndex: ProfilePayloadIndex,
  eligibleCounts: Map<string, number>,
  totalCounts: Map<string, number>,
  summary: ExportParseSummary,
  parseElapsedMs: number,
  prefilterElapsedMs: number,
}

type ExportRow = {
  rowIndex: number,
  line: string,
}

type ScanResult = {
  collector: PreFilterCollector,
  payloadIndex: ProfilePayloadIndex,
  summary: ExportParseSummary,
}

// Rank candidates before loading full builds to limit memory use.
export async function ingestExport(input: LeaderboardExportInput, topN: number): Promise<ExportIngestResult> {
  const parseStartMs = performance.now()
  const scan = await scanExport(input)
  const parseElapsedMs = performance.now() - parseStartMs
  logPhaseMemory('scan')

  console.log(`Pre-filtering to top ${topN} per character...`)
  const prefilterStartMs = performance.now()
  const selection = scan.collector.select(topN)
  const profiles = await readSurvivors(input, selection.survivorsByUid)
  const prefilterElapsedMs = performance.now() - prefilterStartMs

  return {
    profiles,
    payloadIndex: scan.payloadIndex,
    eligibleCounts: selection.eligibleCounts,
    totalCounts: selection.totalCounts,
    summary: scan.summary,
    parseElapsedMs,
    prefilterElapsedMs,
  }
}

async function* readExportRows(paths: string[]): AsyncGenerator<ExportRow> {
  let rowIndex = 0
  for (const path of paths) {
    for await (const line of readGzipLines(path)) {
      if (line.trim().length === 0) continue
      yield { rowIndex: rowIndex++, line }
    }
  }
}

async function scanExport(input: LeaderboardExportInput): Promise<ScanResult> {
  const collector = new PreFilterCollector()
  const payloadIndex: ProfilePayloadIndex = { profiles: {} }
  const characterErrors: CharacterParseError[] = []
  let totalRows = 0
  let profileRows = 0
  let malformedRows = 0
  let parsedProfiles = 0

  for await (const { rowIndex, line } of readExportRows(input.paths)) {
    totalRows++
    const result = parseExportLine(line, characterErrors)
    if (result === ExportLineOutcome.NonProfile) continue
    if (result === ExportLineOutcome.Malformed) {
      malformedRows++
      continue
    }
    profileRows++
    if (result.characters.length === 0) continue

    if (Object.hasOwn(payloadIndex.profiles, result.uid)) {
      throw new Error(`Duplicate profile UID ${result.uid} in export`)
    }
    payloadIndex.profiles[result.uid] = { uid: result.uid, fetchedAt: result.fetchedAt, payloadHash: result.payloadHash }
    parsedProfiles++

    for (let characterIndex = 0; characterIndex < result.characters.length; characterIndex++) {
      collector.add(result.uid, rowIndex, characterIndex, result.characters[characterIndex].unconverted)
    }
  }

  return {
    collector,
    payloadIndex,
    summary: { exportPath: input.displayPath, totalRows, profileRows, malformedRows, parsedProfiles, characterErrors },
  }
}

async function readSurvivors(
  input: LeaderboardExportInput,
  survivorsByUid: Map<string, PreFilterSurvivor[]>,
): Promise<LeaderboardScoringProfile[]> {
  const survivorUidByRow = new Map<number, string>()
  for (const [uid, survivors] of survivorsByUid) {
    survivorUidByRow.set(survivors[0].rowIndex, uid)
  }

  const profilesByUid = new Map<string, LeaderboardScoringProfile>()
  for await (const { rowIndex, line } of readExportRows(input.paths)) {
    const uid = survivorUidByRow.get(rowIndex)
    if (uid === undefined) continue

    // Avoid recording the same parsing errors twice.
    const result = parseExportLine(line, [])
    if (result === ExportLineOutcome.NonProfile || result === ExportLineOutcome.Malformed || result.uid !== uid) {
      throw new Error(`Export changed between passes: row ${rowIndex} no longer holds profile ${uid}`)
    }
    profilesByUid.set(uid, {
      uid,
      fetchedAt: result.fetchedAt,
      payloadHash: result.payloadHash,
      teammateLightCones: extractProfileTeammateLightCones(result.characters),
      characters: survivorsByUid.get(uid)!.map((survivor) => ({
        unconverted: result.characters[survivor.characterIndex].unconverted,
        minified: result.characters[survivor.characterIndex].minified,
        preFilterRank: survivor.preFilterRank,
        qualityOrder: survivor.qualityOrder,
      })),
    })
  }

  // Restore the profile order chosen by the prefilter.
  return [...survivorsByUid.keys()].map((uid) => {
    const profile = profilesByUid.get(uid)
    if (!profile) {
      throw new Error(`Export changed between passes: profile ${uid} not found`)
    }
    return profile
  })
}
