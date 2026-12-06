import type { TFunction } from 'i18next'
import {
  AbilityKind,
  AbilityMeta,
  NULL_TURN_ABILITY,
  type TurnAbility,
  TurnMarker,
} from 'lib/optimization/rotation/turnAbilityConfig'
import type { CharacterId } from 'types/character'
import type Resources from 'types/resources'

// ---- Arrow color/direction for stat diffs ----

const GREEN = '#95ef90'
const RED = '#ff97a9'

export function arrowColor(increase: boolean) {
  return increase ? GREEN : RED
}

export function arrowDirection(increase: boolean) {
  return increase ? '▲' : '▼'
}

// ---- Turn ability i18n display ----

export function getUniqueAbilityName(t: TFunction<'gameData'>, characterId?: CharacterId): string | undefined {
  if (characterId == null) return undefined
  const key = characterId as keyof Resources['gameData']['UniqueAbilityNames']
  return t(($) => $.UniqueAbilityNames[key], { defaultValue: '' }) || undefined
}

export function getAbilityLabel(kind: AbilityKind, t: TFunction<'optimizerTab'>, uniqueAbilityName?: string): string {
  if (kind === AbilityKind.UNIQUE && uniqueAbilityName) return uniqueAbilityName
  return t(($) => $.ComboFilter.ComboOptions[AbilityMeta[kind].label])
}

export function toI18NVisual(ability: TurnAbility, t: TFunction<'optimizerTab'>, uniqueAbilityName?: string): string {
  if (!ability || ability === NULL_TURN_ABILITY) return ''
  const abilityKindVisual = getAbilityLabel(ability.kind, t, uniqueAbilityName)

  switch (ability.marker) {
    case TurnMarker.START:
      return `[ ${abilityKindVisual}`
    case TurnMarker.END:
      return `${abilityKindVisual} ]`
    case TurnMarker.WHOLE:
      return `[ ${abilityKindVisual} ]`
    default:
      return abilityKindVisual
  }
}
