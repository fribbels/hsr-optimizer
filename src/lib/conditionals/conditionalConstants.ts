import type { SetKey } from 'lib/constants/constants'
import type { ComputedStatsObjectExternal } from 'lib/optimization/engine/container/computedStatsContainer'

export const ASHBLAZING_ATK_STACK = 0.06

// Shared Elation slider limits
export const CERTIFIED_BANGER_STACKS_MAX = 400
// Teammate sliders cover Certified Banger from any Elation teammate, up to the ~4500 an E6 Evanescia reaches
export const TEAMMATE_CERTIFIED_BANGER_STACKS_MAX = 5000
export const PUNCHLINE_STACKS_MAX = 100

// Ability types
export const NONE_TYPE = 0

export enum DamageType {
  BASIC = 1,
  SKILL = 2,
  ULT = 4,
  FUA = 8,
  DOT = 16,
  BREAK = 32,
  SUPER_BREAK = 64,
  MEMO = 128,
  ADDITIONAL = 256,
  ELATION = 512,
  ASSIST = 1024,
}

export const BASIC_DMG_TYPE: number = DamageType.BASIC
export const SKILL_DMG_TYPE: number = DamageType.SKILL
export const ULT_DMG_TYPE: number = DamageType.ULT
export const FUA_DMG_TYPE: number = DamageType.FUA
export const DOT_DMG_TYPE: number = DamageType.DOT
export const BREAK_DMG_TYPE: number = DamageType.BREAK
export const SUPER_BREAK_DMG_TYPE: number = DamageType.SUPER_BREAK
export const MEMO_DMG_TYPE: number = DamageType.MEMO
export const ADDITIONAL_DMG_TYPE: number = DamageType.ADDITIONAL
export const ELATION_DMG_TYPE: number = DamageType.ELATION
export const ASSIST_DMG_TYPE: number = DamageType.ASSIST

export enum BuffPriority {
  SELF = 0,
  MEMO = 1,
}

export type SetsType = {
  [K in SetKey]: number
}

export type BasicStatsObject = {
  ['HP%']: number,
  ['ATK%']: number,
  ['DEF%']: number,
  ['SPD%']: number,
  ['HP']: number,
  ['ATK']: number,
  ['DEF']: number,
  ['SPD']: number,
  ['CRIT Rate']: number,
  ['CRIT DMG']: number,
  ['Effect Hit Rate']: number,
  ['Effect RES']: number,
  ['Break Effect']: number,
  ['Energy Regeneration Rate']: number,
  ['Outgoing Healing Boost']: number,

  ['Physical DMG Boost']: number,
  ['Fire DMG Boost']: number,
  ['Ice DMG Boost']: number,
  ['Lightning DMG Boost']: number,
  ['Wind DMG Boost']: number,
  ['Quantum DMG Boost']: number,
  ['Imaginary DMG Boost']: number,
  ['Elation']: number,

  'ELEMENTAL_DMG': number, // ?

  'relicSetIndex': number,
  'ornamentSetIndex': number,
  'id': number,

  'sets': SetsType,
  'x': ComputedStatsObjectExternal,
}
