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
  type CombatBuff,
  CombatBuffType,
} from 'types/form'

export function readCombatBuffFields(input: Record<string, unknown>, id: string): CombatBuff | undefined {
  const { type, disabled } = input
  if (typeof disabled !== 'boolean') return undefined
  if (type === CombatBuffType.StatBuff) {
    const { value, targetTag, damageTags, elementTags } = input
    const statKey = parseCombatStatKey(input.statKey)
    if (!statKey || !finite(value) || !has(combatTargets, targetTag) || !selection(combatDamageTypes, damageTags) || !selection(combatElements, elementTags)) {
      return undefined
    }
    if ((damageTags.length || elementTags.length) && !getAKeyConfig(statKey).hit) return undefined
    return { type, id, disabled, statKey, value, targetTag, damageTags, elementTags }
  }
  if (type === CombatBuffType.ActionModifier) return readActionModifier(input, id, disabled)
  return undefined
}

function readActionModifier(input: Record<string, unknown>, id: string, disabled: boolean): CombatActionModifier | undefined {
  const { kind, element, abilities } = input
  if ((element !== ElementTag.None && !has(combatElements, element)) || !selection(combatAbilities, abilities)) return undefined
  const common = { type: CombatBuffType.ActionModifier as const, id, disabled, element, abilities }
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

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function has<T>(values: readonly T[], value: unknown): value is T {
  return values.some((member) => member === value)
}

function selection<T>(values: readonly T[], input: unknown): input is T[] {
  return Array.isArray(input) && input.every((member) => has(values, member))
}
