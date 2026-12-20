import {
  AKeyName,
  getAKeyConfig,
} from 'lib/optimization/engine/config/keys'
import { ElementTag } from 'lib/optimization/engine/config/tag'
import { DamageFunctionType } from 'lib/optimization/engine/damage/damageCalculator'
import {
  combatAbilities,
  combatDamageTypes,
  combatElements,
  combatTargets,
  critDamageTypes,
  scalingStats,
} from 'lib/optimization/rotation/combatBuffOptions'
import { parseCombatStatKey } from 'lib/optimization/rotation/combatStatKey'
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

    if (!statKey || !finite(value)) return undefined
    if (!has(combatTargets, targetTag)) return undefined
    if (!selection(combatDamageTypes, damageTags)) return undefined
    if (!selection(combatElements, elementTags)) return undefined

    // Action-level stats cannot be restricted to individual hits.
    if ((damageTags.length || elementTags.length) && !getAKeyConfig(statKey).hit) return undefined

    return { type, id, disabled, statKey, value, targetTag, damageTags, elementTags }
  }

  if (type === CombatBuffType.ActionModifier) return readActionModifier(input, id, disabled)
  return undefined
}

function readActionModifier(input: Record<string, unknown>, id: string, disabled: boolean): CombatActionModifier | undefined {
  const { kind, element, abilities } = input
  if (element !== ElementTag.None && !has(combatElements, element)) return undefined
  if (!selection(combatAbilities, abilities)) return undefined

  const common: CombatActionModifierCommon = { type: CombatBuffType.ActionModifier, id, disabled, element, abilities }

  switch (kind) {
    case DamageFunctionType.Crit: {
      const { critScalingStat, critScalingValue, critDamageType } = input
      if (!has(scalingStats, critScalingStat) || !finite(critScalingValue)) return undefined
      if (!selection(critDamageTypes, critDamageType)) return undefined

      return { ...common, kind, critScalingStat, critScalingValue, critDamageType }
    }

    case DamageFunctionType.Dot: {
      const { atkScaling, dotBaseChance } = input
      if (!finite(atkScaling) || !finite(dotBaseChance)) return undefined

      return { ...common, kind, atkScaling, dotBaseChance }
    }

    case DamageFunctionType.Break: {
      const { breakScaling } = input
      if (!finite(breakScaling)) return undefined

      return { ...common, kind, breakScaling }
    }

    case DamageFunctionType.SuperBreak: {
      const { superBreakScaling } = input
      if (!finite(superBreakScaling)) return undefined

      return { ...common, kind, superBreakScaling }
    }

    case DamageFunctionType.Additional: {
      const { atkScaling, critRate, critDamage } = input
      if (!finite(atkScaling) || !finite(critRate) || !finite(critDamage)) return undefined

      return { ...common, kind, atkScaling, critRate, critDamage }
    }

    case DamageFunctionType.Elation: {
      const { elationScaling, punchlineStacks } = input
      if (!finite(elationScaling) || !finite(punchlineStacks)) return undefined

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
      return positive(buff.critScalingValue) && buff.critDamageType.length > 0
    case DamageFunctionType.Elation:
      return positive(buff.elationScaling) && Number.isSafeInteger(buff.punchlineStacks) && buff.punchlineStacks >= 0
    case DamageFunctionType.Dot:
      return positive(buff.atkScaling) && Number.isFinite(buff.dotBaseChance) && buff.dotBaseChance >= 0
    case DamageFunctionType.Additional:
      return positive(buff.atkScaling) && Number.isFinite(buff.critDamage) && buff.critDamage >= 0 && buff.critRate >= 0 && buff.critRate <= 100
    case DamageFunctionType.Break:
      return positive(buff.breakScaling)
    case DamageFunctionType.SuperBreak:
      return positive(buff.superBreakScaling)
  }
}

function positive(value: number): boolean {
  return Number.isFinite(value) && value > 0
}

export function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function has<T>(values: readonly T[], value: unknown): value is T {
  return values.some((member) => member === value)
}

function selection<T>(values: readonly T[], input: unknown): input is T[] {
  return Array.isArray(input) && input.every((member) => has(values, member))
}
