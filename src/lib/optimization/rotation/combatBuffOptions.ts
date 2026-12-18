import { Stats } from 'lib/constants/constants'
import {
  DamageTag,
  ElementTag,
  TargetTag,
} from 'lib/optimization/engine/config/tag'
import { AbilityKind } from 'lib/optimization/rotation/turnAbilityConfig'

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
