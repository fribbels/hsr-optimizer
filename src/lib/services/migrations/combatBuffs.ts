import type { AKeyType } from 'lib/optimization/engine/config/keys'
import { TargetTag } from 'lib/optimization/engine/config/tag'
import { readCombatBuffFields } from 'lib/optimization/rotation/combatBuffFields'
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

const MIGRATION_KEY = 'COMBAT_BUFFS'
const MIGRATION_VALUE = 1

const BETA_STATS: Partial<Record<string, { statKey: AKeyType, multiplier: 1 | 100 }>> = {
  HP: { statKey: 'HP', multiplier: 1 },
  ATK: { statKey: 'ATK', multiplier: 1 },
  DEF: { statKey: 'DEF', multiplier: 1 },
  SPD: { statKey: 'SPD', multiplier: 1 },
  HP_P: { statKey: 'HP_P', multiplier: 100 },
  ATK_P: { statKey: 'ATK_P', multiplier: 100 },
  DEF_P: { statKey: 'DEF_P', multiplier: 100 },
  SPD_P: { statKey: 'SPD_P', multiplier: 100 },
  CR: { statKey: 'CR', multiplier: 100 },
  CD: { statKey: 'CD', multiplier: 100 },
  EHR: { statKey: 'EHR', multiplier: 100 },
  BE: { statKey: 'BE', multiplier: 100 },
  BOOST: { statKey: 'BOOST', multiplier: 100 },
  VULNERABILITY: { statKey: 'VULNERABILITY', multiplier: 100 },
  RES_PEN: { statKey: 'RES_PEN', multiplier: 100 },
  DEF_PEN: { statKey: 'DEF_PEN', multiplier: 100 },
  EFFECT_RES_PEN: { statKey: 'EFFECT_RES_PEN', multiplier: 100 },
  BREAK_EFFICIENCY: { statKey: 'BREAK_EFFICIENCY_BOOST', multiplier: 100 },
}

export function migrateCombatBuffs(saveData: HsrOptimizerSaveFormat) {
  for (const character of saveData.characters) {
    const combatBuffs = normalizeCombatBuffs(character.form.combatBuffs)
    character.form = { ...character.form, combatBuffs }
  }
  saveData.completedMigrations ??= {}
  saveData.completedMigrations[MIGRATION_KEY] = MIGRATION_VALUE
}

function normalizeCombatBuffs(input: unknown): CombatBuffItem[] {
  if (Array.isArray(input)) return input.map(readItem).filter((item) => item !== undefined)
  if (!isRecord(input)) return []
  return Object.entries(input).map(([key, value]) => readBetaStat(key, value)).filter((item) => item !== undefined)
}

function readBetaStat(key: string, value: unknown): CombatStatBuff | undefined {
  if (!finite(value) || value === 0 || !Object.hasOwn(BETA_STATS, key)) return undefined
  const mapping = BETA_STATS[key]
  if (!mapping) return undefined
  const amount = mapping.multiplier === 1 ? value : precisionRound(value * mapping.multiplier)
  if (!Number.isFinite(amount)) return undefined
  return {
    statKey: mapping.statKey,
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

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}
