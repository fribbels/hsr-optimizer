import {
  COMPUTE_ENGINE_CPU,
  type ComputeEngine,
} from 'lib/constants/constants'
import {
  localeNumberComma,
  tNs,
} from 'lib/utils/i18nUtils'
import { msToReadable } from 'lib/utils/miscUtils'

export function calculateProgressText(
  startTime: number | null,
  optimizerEndTime: number | null,
  permutations: number,
  permutationsSearched: number,
  optimizationInProgress: boolean,
  optimizerRunningEngine: ComputeEngine,
  optimizerProgress: number = 0,
) {
  const t = tNs('optimizerTab', 'Sidebar.ProgressText')
  if (!startTime) {
    return t(($) => $.Progress) // Progress
  }

  let endTime = Date.now()
  if (optimizerEndTime) {
    endTime = optimizerEndTime
  }

  const msDiff = endTime - startTime
  if (!optimizerEndTime && msDiff < 5_000 && optimizerProgress < 0.05 || !permutationsSearched) {
    return t(($) => $.CalculatingETA) // Progress  (calculating ETA..)
  }

  // ETA based on dispatch progress (wall-clock proportional) rather than valid-perm progress
  const msRemaining = optimizerProgress > 0
    ? Math.max(0, msDiff / optimizerProgress * (1 - optimizerProgress))
    : 0
  const perSecond = permutationsSearched / (msDiff / 1000)
  const rate = localeNumberComma(Math.floor(perSecond))
  return optimizationInProgress
    ? t(($) => $.TimeRemaining, { rate, timeRemaining: msToReadable(msRemaining) })
    : t(($) => $.Finished, { rate })
}
