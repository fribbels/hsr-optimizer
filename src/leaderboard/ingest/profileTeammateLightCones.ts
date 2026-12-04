import type {
  ParsedCharacter,
  ProfileTeammateLightCones,
} from 'leaderboard/shared/types'
import { getGameMetadata } from 'lib/state/gameMetadata'
import type { CharacterId } from 'types/character'
import type { LightConeId } from 'types/lightCone'

export function extractProfileTeammateLightCones(characters: ParsedCharacter[]): ProfileTeammateLightCones {
  const lightCones: ProfileTeammateLightCones = {}
  const metadata = getGameMetadata()

  for (const { unconverted } of characters) {
    const characterId = String(unconverted.avatarId) as CharacterId
    const equipment = unconverted.equipment
    if (!metadata.characters[characterId] || !equipment) continue

    const lightCone = String(equipment.tid) as LightConeId
    const lightConeSuperimposition = equipment.rank
    if (
      !metadata.lightCones[lightCone]
      || !Number.isInteger(lightConeSuperimposition)
      || lightConeSuperimposition < 1
      || lightConeSuperimposition > 5
    ) continue

    lightCones[characterId] = { lightCone, lightConeSuperimposition }
  }

  return lightCones
}
