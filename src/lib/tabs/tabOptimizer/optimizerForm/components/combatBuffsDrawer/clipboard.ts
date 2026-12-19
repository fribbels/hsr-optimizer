import { DamageFunctionType } from 'lib/optimization/engine/damage/damageCalculator'
import { readCombatBuffFields } from 'lib/optimization/rotation/combatBuffFields'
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

export async function readBuffFromClipboard(): Promise<CombatBuffItem | undefined> {
  const text = await navigator.clipboard.readText()
  try {
    return parseClipboardItem(JSON.parse(text))
  } catch {
    return undefined
  }
}

export function parseClipboardItem(input: unknown): CombatBuffItem | undefined {
  if (!isRecord(input)) return undefined
  if (input.type !== CombatBuffType.Group) return parseEffect(input)
  const { name, disabled, buffs } = input
  if (typeof name !== 'string' || typeof disabled !== 'boolean' || !Array.isArray(buffs)) return undefined
  const members: CombatBuff[] = []
  for (const value of buffs) {
    if (!isRecord(value)) return undefined
    const effect = parseEffect(value)
    if (!effect) return undefined
    members.push(effect)
  }
  return { id: uuid(), type: CombatBuffType.Group, name, disabled, buffs: members }
}

function unique(values: readonly unknown[]) {
  return new Set(values).size === values.length
}

function parseEffect(input: Record<string, unknown>): CombatBuff | undefined {
  const effect = readCombatBuffFields(input, uuid())
  if (!effect) return undefined
  if (effect.type === CombatBuffType.StatBuff) {
    return unique(effect.damageTags) && unique(effect.elementTags) ? effect : undefined
  }
  if (!unique(effect.abilities) || (effect.kind === DamageFunctionType.Crit && !unique(effect.critDamageType))) return undefined
  return effect
}
