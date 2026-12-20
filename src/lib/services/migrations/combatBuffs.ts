import { AKeyName } from 'lib/optimization/engine/config/keys'
import { TargetTag } from 'lib/optimization/engine/config/tag'
import {
  finite,
  readCombatBuffFields,
} from 'lib/optimization/rotation/combatBuffFields'
import type { CombatStatKey } from 'lib/optimization/rotation/combatStatKey'
import { precisionRound } from 'lib/utils/mathUtils'
import { uuid } from 'lib/utils/miscUtils'
import { isRecord } from 'lib/utils/objectUtils'
import {
  type CombatBuff,
  type CombatBuffItem,
  CombatBuffType,
  type CombatStatBuff,
} from 'types/form'
import type { HsrOptimizerSaveFormat } from 'types/store'

const BETA_FLAT_STATS: readonly CombatStatKey[] = [
  AKeyName.HP,
  AKeyName.ATK,
  AKeyName.DEF,
  AKeyName.SPD,
]

const BETA_PERCENT_STATS: readonly CombatStatKey[] = [
  AKeyName.HP_P,
  AKeyName.ATK_P,
  AKeyName.DEF_P,
  AKeyName.SPD_P,
  AKeyName.CR,
  AKeyName.CD,
  AKeyName.EHR,
  AKeyName.BE,
  AKeyName.BOOST,
  AKeyName.VULNERABILITY,
  AKeyName.RES_PEN,
  AKeyName.DEF_PEN,
  AKeyName.EFFECT_RES_PEN,
]

export function migrateCombatBuffs(saveData: HsrOptimizerSaveFormat) {
  for (const character of saveData.characters) {
    const combatBuffs = normalizeCombatBuffs(character.form.combatBuffs)
    character.form = { ...character.form, combatBuffs }
  }
}

function normalizeCombatBuffs(input: unknown): CombatBuffItem[] {
  // Current saves and early editor builds store an array of effects.
  if (Array.isArray(input)) {
    return input.map(readItem).filter((item) => item !== undefined)
  }

  if (!isRecord(input)) return []

  // Beta stored a dictionary of stat names and internal values.
  return Object.entries(input)
    .map(([key, value]) => readBetaStat(key, value))
    .filter((item) => item !== undefined)
}

function readBetaStat(key: string, value: unknown): CombatStatBuff | undefined {
  if (!finite(value)) return undefined

  const flatKey = BETA_FLAT_STATS.find((stat) => stat === key)
  const statKey = key === 'BREAK_EFFICIENCY'
    ? AKeyName.BREAK_EFFICIENCY_BOOST
    : flatKey ?? BETA_PERCENT_STATS.find((stat) => stat === key)
  if (!statKey) return undefined

  const amount = flatKey ? value : precisionRound(value * 100)
  if (!Number.isFinite(amount) || amount === 0) return undefined

  return {
    statKey,
    value: amount,
    type: CombatBuffType.StatBuff,
    id: uuid(),
    targetTag: TargetTag.FullTeam,
    damageTags: [],
    elementTags: [],
    disabled: false,
  }
}

function readItem(input: unknown): CombatBuffItem | undefined {
  if (!isRecord(input)) return undefined

  const { type, id, disabled, name, buffs } = input
  if (type !== CombatBuffType.Group) return readEffect(input)

  if (typeof id !== 'string' || typeof disabled !== 'boolean' || typeof name !== 'string' || !Array.isArray(buffs)) return undefined

  return { type, id, disabled, name, buffs: buffs.map(readEffect).filter((effect) => effect !== undefined) }
}

function readEffect(input: unknown): CombatBuff | undefined {
  if (!isRecord(input) || typeof input.id !== 'string') return undefined

  return readCombatBuffFields(input, input.id)
}
