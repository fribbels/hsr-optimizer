import { minifiedLightConeId } from 'leaderboard/shared/profileCompression'
import {
  newLcHeight,
  parentW,
} from 'lib/constants/constantsUi'
import {
  computeLcTransform,
  DEFAULT_LC_IMAGE_OFFSET,
  LC_PORTRAIT_HEIGHT_TO_WIDTH_RATIO,
} from 'lib/rendering/lcImageTransform'
import { getGameMetadata } from 'lib/state/gameMetadata'
import { loadCharacterData } from 'lib/tabs/tabLeaderboard/leaderboardDataLoader'
import type { UserLeaderboardRank } from 'lib/tabs/tabLeaderboard/leaderboardUidLookup'
import type { LightConeId } from 'types/lightCone'

/**
 * The light cone strip is the showcase light cone card scaled down: the same box (parentW x newLcHeight, 422 x 150) and
 * the same crop (`computeLcTransform` with each light cone's `imageOffset`) computed at that exact size. The vertical
 * offset is stored as a percentage of the rendered image height so it holds at any scaled width.
 */
export type LightConeStripTransform = { dyPct: number, scale: number }

const LIGHT_CONE_STRIP_REFERENCE_WIDTH = parentW
const LIGHT_CONE_STRIP_REFERENCE_HEIGHT = newLcHeight
export const LIGHT_CONE_STRIP_ASPECT = LIGHT_CONE_STRIP_REFERENCE_WIDTH / LIGHT_CONE_STRIP_REFERENCE_HEIGHT

function getLightConeStripTransform(lightConeId: LightConeId | null): LightConeStripTransform {
  const offset = (lightConeId ? getGameMetadata().lightCones[lightConeId]?.imageOffset : undefined) ?? DEFAULT_LC_IMAGE_OFFSET
  const { dy, scale } = computeLcTransform(offset, LIGHT_CONE_STRIP_REFERENCE_WIDTH, LIGHT_CONE_STRIP_REFERENCE_HEIGHT)
  return { dyPct: dy / (LIGHT_CONE_STRIP_REFERENCE_WIDTH * LC_PORTRAIT_HEIGHT_TO_WIDTH_RATIO) * 100, scale }
}

type UserRankBuildDetails = {
  lightConeId: LightConeId | null,
  eidolon: number,
  superimposition: number,
  lightConeStrip: LightConeStripTransform,
}

const EMPTY_BUILD_DETAILS: UserRankBuildDetails = {
  lightConeId: null,
  eidolon: 0,
  superimposition: 1,
  lightConeStrip: { dyPct: 0, scale: 1 },
}

/** Finds the ranked build in the already-loaded board data by its build id. */
export function getUserRankBuildDetails(rank: UserLeaderboardRank): UserRankBuildDetails {
  const configData = loadCharacterData(rank.characterId)?.configs[rank.configType]
  if (!configData) return EMPTY_BUILD_DETAILS

  for (const board of Object.values(configData.teamsById)) {
    const entry = board.entries.find((candidate) => candidate.buildId === rank.buildId)
    if (!entry) continue
    const { character, characterEidolon } = entry.data
    const lightConeId = minifiedLightConeId(character)
    return {
      lightConeId,
      eidolon: characterEidolon,
      superimposition: character.q?.r ?? 1,
      lightConeStrip: getLightConeStripTransform(lightConeId),
    }
  }
  return EMPTY_BUILD_DETAILS
}
