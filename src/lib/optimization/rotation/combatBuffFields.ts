import { getAKeyConfig } from 'lib/optimization/engine/config/keys'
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

// Saves keep valid siblings and paste rejects the whole group. Both need the same
// numeric limits as the editor before any effect reaches CPU or shader calculations.
export function readCombatBuffFields(input: Record<string, unknown>, id: string): CombatBuff | undefined {
  const buff = readFields(input, id)
  return buff && validEffect(buff) ? buff : undefined
}

function readFields(input: Record<string, unknown>, id: string): CombatBuff | undefined {
  const { type, disabled } = input
  if (typeof disabled !== 'boolean') return undefined
  if (type === CombatBuffType.StatBuff) {
    const { value, targetTag, damageTags, elementTags } = input
    const statKey = parseCombatStatKey(input.statKey)
    if (!statKey || !finite(value)) return undefined
    if (!has(combatTargets, targetTag) || !selection(combatDamageTypes, damageTags) || !selection(combatElements, elementTags)) return undefined
    if ((damageTags.length || elementTags.length) && !getAKeyConfig(statKey).hit) return undefined
    return { type, id, disabled, statKey, value, targetTag, damageTags, elementTags }
  }
  if (type === CombatBuffType.ActionModifier) return readActionModifier(input, id, disabled)
  return undefined
}

function readActionModifier(input: Record<string, unknown>, id: string, disabled: boolean): CombatActionModifier | undefined {
  const { kind, element, abilities } = input
  if ((element !== ElementTag.None && !has(combatElements, element)) || !selection(combatAbilities, abilities)) return undefined
  const common: CombatActionModifierCommon = { type: CombatBuffType.ActionModifier, id, disabled, element, abilities }
  switch (kind) {
    case DamageFunctionType.Crit: {
      const { critScalingStat, critScalingValue, critDamageType } = input
      if (!has(scalingStats, critScalingStat) || !finite(critScalingValue) || !selection(critDamageTypes, critDamageType)) return undefined
      return { ...common, kind, critScalingStat, critScalingValue, critDamageType }
    }
    case DamageFunctionType.Dot: {
      const { atkScaling, dotBaseChance } = input
      return finite(atkScaling) && finite(dotBaseChance) ? { ...common, kind, atkScaling, dotBaseChance } : undefined
    }
    case DamageFunctionType.Break: {
      const { breakScaling } = input
      return finite(breakScaling) ? { ...common, kind, breakScaling } : undefined
    }
    case DamageFunctionType.SuperBreak: {
      const { superBreakScaling } = input
      return finite(superBreakScaling) ? { ...common, kind, superBreakScaling } : undefined
    }
    case DamageFunctionType.Additional: {
      const { atkScaling, critRate, critDamage } = input
      return finite(atkScaling) && finite(critRate) && finite(critDamage) ? { ...common, kind, atkScaling, critRate, critDamage } : undefined
    }
    case DamageFunctionType.Elation: {
      const { elationScaling, punchlineStacks } = input
      return finite(elationScaling) && finite(punchlineStacks) ? { ...common, kind, elationScaling, punchlineStacks } : undefined
    }
    default:
      return undefined
  }
}

export function validEffect(buff: CombatBuff): boolean {
  if (buff.type === CombatBuffType.StatBuff) {
    if (!Number.isFinite(buff.value) || buff.value === 0) return false
    // EHP divides by 1 - reduction. The GPU stores the fraction as a float32.
    return buff.statKey !== 'DMG_RED' || Math.fround(buff.value / 100) < 1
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
