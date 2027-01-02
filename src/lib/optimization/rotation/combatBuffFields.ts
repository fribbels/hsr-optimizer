import { AKeyName } from 'lib/optimization/engine/config/keys'
import {
  DAMAGE_TAG_FLAGS,
  ElementTag,
} from 'lib/optimization/engine/config/tag'
import { DamageFunctionType } from 'lib/optimization/engine/damage/damageCalculator'
import {
  combatElements,
  combatStatFilters,
  combatTargets,
  critDamageTypes,
  scalingStats,
} from 'lib/optimization/rotation/combatBuffOptions'
import { parseCombatStatKey } from 'lib/optimization/rotation/combatStatKey'
import { ALL_ABILITIES } from 'lib/optimization/rotation/turnAbilityConfig'
import { isPositiveNumber } from 'lib/utils/mathUtils'
import {
  type CombatActionModifier,
  type CombatActionModifierCommon,
  type CombatBuff,
  CombatBuffType,
} from 'types/form'

// Saves keep valid siblings, while a failed paste rejects the whole group.
export function readCombatBuffFields(input: Record<string, unknown>, id: string): CombatBuff | undefined {
  const buff = readFields(input, id)
  return buff && validEffect(buff) ? buff : undefined
}

// Decode untrusted save and clipboard fields into a typed effect.
function readFields(input: Record<string, unknown>, id: string): CombatBuff | undefined {
  const { type, disabled } = input
  if (typeof disabled !== 'boolean') return undefined

  if (type === CombatBuffType.StatBuff) {
    const { value, targetTag, damageTags, elementTags } = input
    const statKey = parseCombatStatKey(input.statKey)

    if (!statKey || typeof value !== 'number') return undefined
    if (!has(combatTargets, targetTag)) return undefined
    if (!selection(DAMAGE_TAG_FLAGS, damageTags)) return undefined
    if (!selection(combatElements, elementTags)) return undefined

    const filters = combatStatFilters(statKey)
    if (damageTags.length && !filters.damageTypes) return undefined
    if (elementTags.length && !filters.elements) return undefined

    return { type, id, disabled, statKey, value, targetTag, damageTags, elementTags }
  }

  if (type === CombatBuffType.ActionModifier) return readActionModifier(input, id, disabled)
  return undefined
}

function readActionModifier(input: Record<string, unknown>, id: string, disabled: boolean): CombatActionModifier | undefined {
  const { kind, element, abilities } = input
  if (element !== ElementTag.None && !has(combatElements, element)) return undefined
  if (!selection(ALL_ABILITIES, abilities)) return undefined

  const common: CombatActionModifierCommon = { type: CombatBuffType.ActionModifier, id, disabled, element, abilities }

  switch (kind) {
    case DamageFunctionType.Crit: {
      const { critScalingStat, critScalingValue, critDamageType } = input
      if (!has(scalingStats, critScalingStat) || typeof critScalingValue !== 'number') return undefined
      if (!selection(critDamageTypes, critDamageType)) return undefined

      return { ...common, kind, critScalingStat, critScalingValue, critDamageType }
    }

    case DamageFunctionType.Dot: {
      const { atkScaling, dotBaseChance } = input
      if (typeof atkScaling !== 'number' || typeof dotBaseChance !== 'number') return undefined

      return { ...common, kind, atkScaling, dotBaseChance }
    }

    case DamageFunctionType.Break: {
      const { breakScaling } = input
      if (typeof breakScaling !== 'number') return undefined

      return { ...common, kind, breakScaling }
    }

    case DamageFunctionType.SuperBreak: {
      const { superBreakScaling } = input
      if (typeof superBreakScaling !== 'number') return undefined

      return { ...common, kind, superBreakScaling }
    }

    case DamageFunctionType.Additional: {
      const { atkScaling, critRate, critDamage } = input
      if (typeof atkScaling !== 'number' || typeof critRate !== 'number' || typeof critDamage !== 'number') return undefined

      return { ...common, kind, atkScaling, critRate, critDamage }
    }

    case DamageFunctionType.Elation: {
      const { elationScaling, punchlineStacks } = input
      if (typeof elationScaling !== 'number' || typeof punchlineStacks !== 'number') return undefined

      return { ...common, kind, elationScaling, punchlineStacks }
    }

    default:
      return undefined
  }
}

// Enforce the same numeric limits for imported effects and editor drafts.
export function validEffect(buff: CombatBuff): boolean {
  if (buff.type === CombatBuffType.StatBuff) {
    if (!Number.isFinite(buff.value) || buff.value === 0) return false

    // EHP divides by 1 - reduction. The GPU stores the fraction as a float32.
    return buff.statKey !== AKeyName.DMG_RED || Math.fround(buff.value / 100) < 1
  }

  switch (buff.kind) {
    case DamageFunctionType.Crit:
      return isPositiveNumber(buff.critScalingValue) && buff.critDamageType.length > 0
    case DamageFunctionType.Elation:
      return isPositiveNumber(buff.elationScaling) && Number.isSafeInteger(buff.punchlineStacks) && buff.punchlineStacks >= 0
    case DamageFunctionType.Dot:
      return isPositiveNumber(buff.atkScaling) && Number.isFinite(buff.dotBaseChance) && buff.dotBaseChance >= 0
    case DamageFunctionType.Additional:
      return isPositiveNumber(buff.atkScaling)
        && Number.isFinite(buff.critDamage) && buff.critDamage >= 0
        && buff.critRate >= 0 && buff.critRate <= 100
    case DamageFunctionType.Break:
      return isPositiveNumber(buff.breakScaling)
    case DamageFunctionType.SuperBreak:
      return isPositiveNumber(buff.superBreakScaling)
  }
}

function has<T>(values: readonly T[], value: unknown): value is T {
  return values.some((member) => member === value)
}

function selection<T>(values: readonly T[], input: unknown): input is T[] {
  return Array.isArray(input) && input.every((member) => has(values, member))
}
