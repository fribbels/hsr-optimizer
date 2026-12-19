import {
  AKey,
  type AKeyType,
} from 'lib/optimization/engine/config/keys'

// Effective HP is a calculated result, so it cannot be buffed directly.
export type CombatStatKey = Exclude<AKeyType, 'EHP'>

export function isCombatStatKey(value: unknown): value is CombatStatKey {
  return typeof value === 'string' && value !== 'EHP' && Object.hasOwn(AKey, value)
}

// Early editor builds stored numeric stat indices.
// Preserve this order when adding or reordering engine stats.
const LEGACY_COMBAT_STAT_KEYS = Object.freeze(
  [
    'HP_P',
    'ATK_P',
    'DEF_P',
    'SPD_P',
    'HP',
    'ATK',
    'DEF',
    'SPD',
    'CR',
    'CD',
    'EHR',
    'RES',
    'BE',
    'ERR',
    'OHB',
    'BOOST',
    'VULNERABILITY',
    'RES_PEN',
    'DEF_PEN',
    'BREAK_EFFICIENCY_BOOST',
    'FINAL_DMG_BOOST',
    'TRUE_DMG_MODIFIER',
    'PHYSICAL_DMG_BOOST',
    'FIRE_DMG_BOOST',
    'ICE_DMG_BOOST',
    'LIGHTNING_DMG_BOOST',
    'WIND_DMG_BOOST',
    'QUANTUM_DMG_BOOST',
    'IMAGINARY_DMG_BOOST',
    'ELATION',
    'MERRYMAKING',
    'UNCONVERTIBLE_HP_BUFF',
    'UNCONVERTIBLE_ATK_BUFF',
    'UNCONVERTIBLE_DEF_BUFF',
    'UNCONVERTIBLE_SPD_BUFF',
    'UNCONVERTIBLE_CR_BUFF',
    'UNCONVERTIBLE_CD_BUFF',
    'UNCONVERTIBLE_EHR_BUFF',
    'UNCONVERTIBLE_BE_BUFF',
    'UNCONVERTIBLE_OHB_BUFF',
    'UNCONVERTIBLE_RES_BUFF',
    'UNCONVERTIBLE_ERR_BUFF',
    'UNCONVERTIBLE_ELATION_BUFF',
    'DMG_RED',
    'EHP',
    'EFFECT_RES_PEN',
    'CR_BOOST',
    'CD_BOOST',
    'SUPER_BREAK_MODIFIER',
  ] satisfies AKeyType[],
)

export function parseCombatStatKey(value: unknown): CombatStatKey | undefined {
  const key = typeof value === 'number' && Number.isInteger(value) ? LEGACY_COMBAT_STAT_KEYS[value] : value
  return isCombatStatKey(key) ? key : undefined
}
