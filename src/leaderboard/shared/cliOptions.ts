import {
  commandLineArgs,
  homeDir,
  resolvePath,
} from 'leaderboard/shared/nodeFacade'
import {
  AEON_SCORE,
  PUBLIC_TOP_N,
} from 'leaderboard/shared/publicBoardLimits'

const FLAG_EXPORT_PATH = '--export-path'
const FLAG_PRIVATE_OUTPUT_PATH = '--private-output-path'
const FLAG_PUBLIC_OUTPUT_PATH = '--public-output-path'
const FLAG_TOP_N = '--top-n'
const FLAG_TOP_N_PUBLIC = '--top-n-public'
const FLAG_WORKER_THREADS = '--worker-threads'
const FLAG_BUILD_SCORE_CACHE_DB_PATH = '--build-score-cache-db-path'
const FLAG_REFERENCE_CACHE_DIR = '--reference-cache-dir'
const FLAG_CONVERGE_SCORE_THRESHOLD = '--converge-score-threshold'
const FLAG_CONVERGENCE_PATIENCE = '--convergence-patience'
const FLAG_PRUNE_BUILD_SCORE_CACHE = '--prune-build-score-cache'
const FLAG_FRESH_RUN = '--fresh-run'
const FLAG_REFRESH_CHARACTER = '--refresh-character'
const FLAG_REFRESH_OLDEST_CHARACTER = '--refresh-oldest-character'
const FLAG_PRINT_CONFIG = '--print-config'
const FLAG_HELP = '--help'

const DEFAULT_WORKER_THREADS = 8
const DEFAULT_CONVERGENCE_PATIENCE = 1

export type LeaderboardCliOptions = Readonly<MutableLeaderboardCliOptions>

export class LeaderboardCliOptionsError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LeaderboardCliOptionsError'
  }
}

type MutableLeaderboardCliOptions = {
  exportPath?: string,
  privateOutputPath: string,
  publicOutputPath: string,
  topN: number,
  topNPublic: number,
  workerThreads: number,
  buildScoreCacheDbPath: string,
  referenceCacheDir?: string,
  convergeScoreThreshold?: number,
  convergencePatience: number,
  pruneBuildScoreCache: boolean,
  freshRun: boolean,
  refreshCharacter?: string,
  refreshOldestCharacter: boolean,
  printConfig: boolean,
  help: boolean,
}

function defaultLeaderboardCliOptions(): MutableLeaderboardCliOptions {
  return {
    privateOutputPath: resolvePath(homeDir(), 'leaderboard-cache/private-ranked-output'),
    publicOutputPath: './public/leaderboard/leaderboard.json',
    topN: 100,
    topNPublic: PUBLIC_TOP_N,
    workerThreads: DEFAULT_WORKER_THREADS,
    buildScoreCacheDbPath: resolvePath(homeDir(), 'leaderboard-cache/leaderboard-build-score-cache.sqlite'),
    convergencePatience: DEFAULT_CONVERGENCE_PATIENCE,
    pruneBuildScoreCache: false,
    freshRun: false,
    refreshOldestCharacter: false,
    printConfig: false,
    help: false,
  }
}

export function parseLeaderboardCliOptions(args: readonly string[]): LeaderboardCliOptions {
  const options = defaultLeaderboardCliOptions()

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]

    switch (arg) {
      case FLAG_EXPORT_PATH:
        options.exportPath = readOptionValue(args, i)
        i++
        break
      case FLAG_PRIVATE_OUTPUT_PATH:
        options.privateOutputPath = readOptionValue(args, i)
        i++
        break
      case FLAG_PUBLIC_OUTPUT_PATH:
        options.publicOutputPath = readOptionValue(args, i)
        i++
        break
      case FLAG_TOP_N:
        options.topN = parsePositiveInteger(readOptionValue(args, i), FLAG_TOP_N)
        i++
        break
      case FLAG_TOP_N_PUBLIC:
        options.topNPublic = parsePositiveInteger(readOptionValue(args, i), FLAG_TOP_N_PUBLIC)
        i++
        break
      case FLAG_WORKER_THREADS:
        options.workerThreads = parsePositiveInteger(readOptionValue(args, i), FLAG_WORKER_THREADS)
        i++
        break
      case FLAG_BUILD_SCORE_CACHE_DB_PATH:
        options.buildScoreCacheDbPath = readOptionValue(args, i)
        i++
        break
      case FLAG_REFERENCE_CACHE_DIR:
        options.referenceCacheDir = readOptionValue(args, i)
        i++
        break
      case FLAG_CONVERGE_SCORE_THRESHOLD:
        options.convergeScoreThreshold = parsePositiveNumber(readOptionValue(args, i), FLAG_CONVERGE_SCORE_THRESHOLD)
        i++
        break
      case FLAG_CONVERGENCE_PATIENCE:
        options.convergencePatience = parsePositiveInteger(readOptionValue(args, i), FLAG_CONVERGENCE_PATIENCE)
        i++
        break
      case FLAG_PRUNE_BUILD_SCORE_CACHE:
        options.pruneBuildScoreCache = true
        break
      case FLAG_FRESH_RUN:
        options.freshRun = true
        break
      case FLAG_REFRESH_CHARACTER:
        options.refreshCharacter = readOptionValue(args, i)
        i++
        break
      case FLAG_REFRESH_OLDEST_CHARACTER:
        options.refreshOldestCharacter = true
        break
      case FLAG_PRINT_CONFIG:
        options.printConfig = true
        break
      case FLAG_HELP:
        options.help = true
        break
      default:
        throw new LeaderboardCliOptionsError(`Unknown leaderboard option: ${arg}`)
    }
  }

  if (options.freshRun && options.pruneBuildScoreCache) {
    throw new LeaderboardCliOptionsError(
      `${FLAG_FRESH_RUN} and ${FLAG_PRUNE_BUILD_SCORE_CACHE} cannot be used together`,
    )
  }

  if (options.refreshCharacter && options.refreshOldestCharacter) {
    throw new LeaderboardCliOptionsError(`${FLAG_REFRESH_CHARACTER} and ${FLAG_REFRESH_OLDEST_CHARACTER} cannot be used together`)
  }
  if ((options.refreshCharacter || options.refreshOldestCharacter) && (options.freshRun || options.pruneBuildScoreCache)) {
    throw new LeaderboardCliOptionsError('Character refresh cannot be combined with cache maintenance flags')
  }

  options.topNPublic = Math.min(options.topNPublic, options.topN)
  return Object.freeze({ ...options })
}

export function readLeaderboardCliOptions(): LeaderboardCliOptions {
  return parseLeaderboardCliOptions(commandLineArgs())
}

export function leaderboardCliUsage(command = 'npm run leaderboard --'): string {
  return [
    `Usage: ${command} [options]`,
    '',
    'Options:',
    `  ${FLAG_EXPORT_PATH} <path>`,
    `  ${FLAG_PRIVATE_OUTPUT_PATH} <path>`,
    `  ${FLAG_PUBLIC_OUTPUT_PATH} <path>`,
    `  ${FLAG_TOP_N} <n>`,
    `  ${FLAG_TOP_N_PUBLIC} <n>`,
    `  ${FLAG_WORKER_THREADS} <n>  Profile workers (default ${DEFAULT_WORKER_THREADS})`,
    `  ${FLAG_BUILD_SCORE_CACHE_DB_PATH} <path>`,
    `  ${FLAG_REFERENCE_CACHE_DIR} <path>  Opt in to a per-run benchmark/perfection cache under this directory`,
    `  ${FLAG_CONVERGE_SCORE_THRESHOLD} <score>  Keep scoring a character while a batch adds an entry at or above this score (e.g. ${AEON_SCORE} for AEON)`,
    `  ${FLAG_CONVERGENCE_PATIENCE} <n>  Consecutive unproductive batches before a character stops (default ${DEFAULT_CONVERGENCE_PATIENCE})`,
    `  ${FLAG_PRUNE_BUILD_SCORE_CACHE}`,
    `  ${FLAG_FRESH_RUN}`,
    `  ${FLAG_REFRESH_CHARACTER} <id>`,
    `  ${FLAG_REFRESH_OLDEST_CHARACTER}`,
    `  ${FLAG_PRINT_CONFIG}`,
    `  ${FLAG_HELP}`,
  ].join('\n')
}

function readOptionValue(args: readonly string[], optionIndex: number): string {
  const option = args[optionIndex]
  const value = args[optionIndex + 1]

  if (!value || value.startsWith('--')) {
    throw new LeaderboardCliOptionsError(`Missing value for leaderboard option: ${option}`)
  }

  return value
}

function parsePositiveNumber(value: string, option: string): number {
  const parsed = Number(value)
  if (!/^\d+(\.\d+)?$/.test(value) || !Number.isFinite(parsed) || parsed <= 0) {
    throw new LeaderboardCliOptionsError(`Invalid positive number for ${option}: ${value}`)
  }
  return parsed
}

function parsePositiveInteger(value: string, option: string): number {
  if (!/^[1-9]\d*$/.test(value)) {
    throw new LeaderboardCliOptionsError(`Invalid positive integer for ${option}: ${value}`)
  }

  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed)) {
    throw new LeaderboardCliOptionsError(`Invalid safe positive integer for ${option}: ${value}`)
  }

  return parsed
}
