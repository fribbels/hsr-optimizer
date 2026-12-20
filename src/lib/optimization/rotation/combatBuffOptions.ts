import { Stats } from 'lib/constants/constants'
import {
  AKeyName,
  AKeyNames,
} from 'lib/optimization/engine/config/keys'
import {
  DamageTag,
  ElementTag,
  TargetTag,
} from 'lib/optimization/engine/config/tag'
import {
  type CombatStatKey,
  isCombatStatKey,
} from 'lib/optimization/rotation/combatStatKey'
import { AbilityKind } from 'lib/optimization/rotation/turnAbilityConfig'

export const combatStatGroups: readonly (readonly CombatStatKey[])[] = [
  [
    AKeyName.ATK_P,
    AKeyName.ATK,
    AKeyName.CR,
    AKeyName.CD,
    AKeyName.SPD,
    AKeyName.SPD_P,
    AKeyName.CR_BOOST,
    AKeyName.CD_BOOST,
  ],
  [
    AKeyName.BOOST,
    AKeyName.DEF_PEN,
    AKeyName.RES_PEN,
    AKeyName.VULNERABILITY,
    AKeyName.FINAL_DMG_BOOST,
    AKeyName.TRUE_DMG_MODIFIER,
  ],
  [
    AKeyName.HP_P,
    AKeyName.HP,
    AKeyName.DEF_P,
    AKeyName.DEF,
    AKeyName.DMG_RED,
  ],
  [
    AKeyName.BE,
    AKeyName.BREAK_EFFICIENCY_BOOST,
    AKeyName.SUPER_BREAK_MODIFIER,
    AKeyName.ELATION,
    AKeyName.MERRYMAKING,
  ],
  [
    AKeyName.EHR,
    AKeyName.RES,
    AKeyName.EFFECT_RES_PEN,
    AKeyName.ERR,
    AKeyName.OHB,
  ],
  [
    AKeyName.PHYSICAL_DMG_BOOST,
    AKeyName.FIRE_DMG_BOOST,
    AKeyName.ICE_DMG_BOOST,
    AKeyName.LIGHTNING_DMG_BOOST,
    AKeyName.WIND_DMG_BOOST,
    AKeyName.QUANTUM_DMG_BOOST,
    AKeyName.IMAGINARY_DMG_BOOST,
  ],
  AKeyNames.filter(isCombatStatKey).filter((key) => key.startsWith('UNCONVERTIBLE_')),
]

export const combatTargets = [
  TargetTag.FullTeam,
  TargetTag.SingleTarget,
  TargetTag.Pet,
  TargetTag.Memosprite,
  TargetTag.Summon,
  TargetTag.SelfAndPet,
  TargetTag.SelfAndMemosprite,
  TargetTag.SelfAndSummon,
] as const

export const combatElements = [
  ElementTag.Physical,
  ElementTag.Fire,
  ElementTag.Ice,
  ElementTag.Lightning,
  ElementTag.Wind,
  ElementTag.Quantum,
  ElementTag.Imaginary,
] as const

export const combatDamageTypes = [
  DamageTag.BASIC,
  DamageTag.SKILL,
  DamageTag.ULT,
  DamageTag.FUA,
  DamageTag.DOT,
  DamageTag.BREAK,
  DamageTag.SUPER_BREAK,
  DamageTag.MEMO,
  DamageTag.ADDITIONAL,
  DamageTag.ELATION,
  DamageTag.ASSIST,
] as const

export const combatAbilities = [
  AbilityKind.BASIC,
  AbilityKind.SKILL,
  AbilityKind.ULT,
  AbilityKind.FUA,
  AbilityKind.DOT,
  AbilityKind.BREAK,
  AbilityKind.MEMO_SKILL,
  AbilityKind.MEMO_TALENT,
  AbilityKind.ELATION_SKILL,
  AbilityKind.UNIQUE,
] as const

export const critDamageTypes = [
  DamageTag.BASIC,
  DamageTag.SKILL,
  DamageTag.ULT,
  DamageTag.FUA,
  DamageTag.ADDITIONAL,
  DamageTag.ASSIST,
] as const

export const scalingStats = [Stats.ATK, Stats.HP, Stats.DEF] as const

export type CombatTarget = typeof combatTargets[number]
export type CombatElement = typeof combatElements[number]
export type CombatDamageType = typeof combatDamageTypes[number]
export type CombatAbility = typeof combatAbilities[number]
