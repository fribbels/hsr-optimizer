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
  let input: unknown
  try {
    input = JSON.parse(text)
  } catch {
    return undefined
  }

  return parseClipboardItem(input)
}

export function parseClipboardItem(input: unknown): CombatBuffItem | undefined {
  if (!isRecord(input)) return undefined
  if (input.type !== CombatBuffType.Group) return parseEffect(input)

  const { name, disabled, buffs } = input
  if (typeof name !== 'string' || typeof disabled !== 'boolean') return undefined
  if (!Array.isArray(buffs)) return undefined

  // Reject the whole group if a member is invalid. A partial paste would silently lose effects.
  const members: CombatBuff[] = []
  for (const value of buffs) {
    if (!isRecord(value)) return undefined

    const effect = parseEffect(value)
    if (!effect) return undefined

    members.push(effect)
  }

  return {
    id: uuid(),
    type: CombatBuffType.Group,
    name,
    disabled,
    buffs: members,
  }
}

function parseEffect(input: Record<string, unknown>): CombatBuff | undefined {
  const effect = readCombatBuffFields(input, uuid())
  if (!effect) return undefined

  if (effect.type === CombatBuffType.StatBuff) {
    if (!unique(effect.damageTags) || !unique(effect.elementTags)) return undefined
  } else {
    if (!unique(effect.abilities)) return undefined
    if (effect.kind === DamageFunctionType.Crit && !unique(effect.critDamageType)) return undefined
  }

  return effect
}

function unique(values: readonly unknown[]) {
  return new Set(values).size === values.length
}
