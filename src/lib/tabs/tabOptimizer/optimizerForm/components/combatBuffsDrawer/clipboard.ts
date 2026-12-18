import { DamageFunctionType } from 'lib/optimization/engine/damage/damageCalculator'
import { readCombatBuffFields } from 'lib/optimization/rotation/combatBuffFields'
import { validEffect } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import { uuid } from 'lib/utils/miscUtils'
import { isRecord } from 'lib/utils/objectUtils'
import {
  type CombatBuff,
  type CombatBuffItem,
  CombatBuffType,
} from 'types/form'

export async function writeBuffToClipboard(item: CombatBuffItem) {
  await navigator.clipboard.writeText(JSON.stringify(item))
}

export async function readBuffFromClipboard() {
  const text = await navigator.clipboard.readText()
  try {
    return parseClipboardItem(JSON.parse(text))
  } catch {
    return null
  }
}

export function parseClipboardItem(input: unknown): CombatBuffItem | null {
  if (!isRecord(input)) return null
  if (input.type !== CombatBuffType.Group) return parseEffect(input)
  const { name, disabled, buffs } = input
  if (typeof name !== 'string' || typeof disabled !== 'boolean' || !Array.isArray(buffs)) return null
  const members: CombatBuff[] = []
  for (const value of buffs) {
    if (!isRecord(value)) return null
    const effect = parseEffect(value)
    if (!effect) return null
    members.push(effect)
  }
  return { id: uuid(), type: CombatBuffType.Group, name, disabled, buffs: members }
}

function unique(values: readonly unknown[]) {
  return new Set(values).size === values.length
}

function parseEffect(input: Record<string, unknown>): CombatBuff | null {
  const effect = readCombatBuffFields(input, uuid())
  if (!effect || !validEffect(effect)) return null
  if (effect.type === CombatBuffType.StatBuff) {
    return unique(effect.damageTags) && unique(effect.elementTags) ? effect : null
  }
  if (!unique(effect.abilities) || (effect.kind === DamageFunctionType.Crit && !unique(effect.critDamageType))) return null
  return effect
}
