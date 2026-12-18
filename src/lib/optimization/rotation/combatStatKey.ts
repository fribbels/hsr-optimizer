import {
  AKey,
  type AKeyType,
} from 'lib/optimization/engine/config/keys'

// Numeric stat keys were written by PR #1925 before saves used names.
// Keep this ordering fixed when the engine's stat indices change.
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

export function parseCombatStatKey(value: unknown): AKeyType | undefined {
  if (typeof value === 'string' && Object.hasOwn(AKey, value)) return value as AKeyType
  if (typeof value === 'number' && Number.isInteger(value)) return LEGACY_COMBAT_STAT_KEYS[value]
  return undefined
}
