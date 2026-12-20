import {
  AKeyName,
  type AKeyType,
} from 'lib/optimization/engine/config/keys'

// Effective HP is a calculated result, so it cannot be buffed directly.
export type CombatStatKey = Exclude<AKeyType, typeof AKeyName.EHP>

// Only early editor builds saved numeric IDs. Never add new stats here or reuse an ID.
// Current saves use names from AKeyName, independent of engine order.
const LEGACY_COMBAT_STAT_KEYS: Readonly<Partial<Record<number, CombatStatKey>>> = {
  0: AKeyName.HP_P,
  1: AKeyName.ATK_P,
  2: AKeyName.DEF_P,
  3: AKeyName.SPD_P,
  4: AKeyName.HP,
  5: AKeyName.ATK,
  6: AKeyName.DEF,
  7: AKeyName.SPD,
  8: AKeyName.CR,
  9: AKeyName.CD,
  10: AKeyName.EHR,
  11: AKeyName.RES,
  12: AKeyName.BE,
  13: AKeyName.ERR,
  14: AKeyName.OHB,
  15: AKeyName.BOOST,
  16: AKeyName.VULNERABILITY,
  17: AKeyName.RES_PEN,
  18: AKeyName.DEF_PEN,
  19: AKeyName.BREAK_EFFICIENCY_BOOST,
  20: AKeyName.FINAL_DMG_BOOST,
  21: AKeyName.TRUE_DMG_MODIFIER,
  22: AKeyName.PHYSICAL_DMG_BOOST,
  23: AKeyName.FIRE_DMG_BOOST,
  24: AKeyName.ICE_DMG_BOOST,
  25: AKeyName.LIGHTNING_DMG_BOOST,
  26: AKeyName.WIND_DMG_BOOST,
  27: AKeyName.QUANTUM_DMG_BOOST,
  28: AKeyName.IMAGINARY_DMG_BOOST,
  29: AKeyName.ELATION,
  30: AKeyName.MERRYMAKING,
  31: AKeyName.UNCONVERTIBLE_HP_BUFF,
  32: AKeyName.UNCONVERTIBLE_ATK_BUFF,
  33: AKeyName.UNCONVERTIBLE_DEF_BUFF,
  34: AKeyName.UNCONVERTIBLE_SPD_BUFF,
  35: AKeyName.UNCONVERTIBLE_CR_BUFF,
  36: AKeyName.UNCONVERTIBLE_CD_BUFF,
  37: AKeyName.UNCONVERTIBLE_EHR_BUFF,
  38: AKeyName.UNCONVERTIBLE_BE_BUFF,
  39: AKeyName.UNCONVERTIBLE_OHB_BUFF,
  40: AKeyName.UNCONVERTIBLE_RES_BUFF,
  41: AKeyName.UNCONVERTIBLE_ERR_BUFF,
  42: AKeyName.UNCONVERTIBLE_ELATION_BUFF,
  43: AKeyName.DMG_RED,
  // 44 was EHP and must remain unused.
  45: AKeyName.EFFECT_RES_PEN,
  46: AKeyName.CR_BOOST,
  47: AKeyName.CD_BOOST,
  48: AKeyName.SUPER_BREAK_MODIFIER,
}

export function isCombatStatKey(value: unknown): value is CombatStatKey {
  return typeof value === 'string' && value !== AKeyName.EHP && Object.hasOwn(AKeyName, value)
}

export function parseCombatStatKey(value: unknown): CombatStatKey | undefined {
  if (isCombatStatKey(value)) return value
  if (typeof value !== 'number' || !Object.hasOwn(LEGACY_COMBAT_STAT_KEYS, value)) return undefined

  return LEGACY_COMBAT_STAT_KEYS[value]
}
