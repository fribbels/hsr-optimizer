import { Stats } from 'lib/constants/constants'
import { AKeyNames } from 'lib/optimization/engine/config/keys'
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

export const combatStatGroups: CombatStatKey[][] = [
  ['ATK_P', 'ATK', 'CR', 'CD', 'SPD', 'SPD_P', 'CR_BOOST', 'CD_BOOST'],
  ['BOOST', 'DEF_PEN', 'RES_PEN', 'VULNERABILITY', 'FINAL_DMG_BOOST', 'TRUE_DMG_MODIFIER'],
  ['HP_P', 'HP', 'DEF_P', 'DEF', 'DMG_RED'],
  ['BE', 'BREAK_EFFICIENCY_BOOST', 'SUPER_BREAK_MODIFIER', 'ELATION', 'MERRYMAKING'],
  ['EHR', 'RES', 'EFFECT_RES_PEN', 'ERR', 'OHB'],
  [
    'PHYSICAL_DMG_BOOST',
    'FIRE_DMG_BOOST',
    'ICE_DMG_BOOST',
    'LIGHTNING_DMG_BOOST',
    'WIND_DMG_BOOST',
    'QUANTUM_DMG_BOOST',
    'IMAGINARY_DMG_BOOST',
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
