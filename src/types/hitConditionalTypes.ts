import type {
  AKeyValue,
} from 'lib/optimization/engine/config/keys'
import type {
  DamageTag,
  ElementTag,
  OutputTag,
} from 'lib/optimization/engine/config/tag'
import type {
  DamageFunctionType,
} from 'lib/optimization/engine/damage/damageCalculator'

export enum ConversionType {
  Linear,
  Discrete,
}

export interface AbilityDefinition {
  actionKind?: string
  hits: HitDefinition[]
}

// Runtime fields added to all hits during execution
interface HitRuntime {
  localHitIndex: number
  registerIndex: number
  sourceEntityIndex: number
  scalingEntityIndex: number // Entity whose ATK/HP/DEF to use for scaling (defaults to sourceEntityIndex)
  computedTrueDmgModifier?: number // Set during simulation for chart rendering, not used in damage calc
}

// Base properties shared by all hit types
interface BaseHitDefinition {
  sourceEntity?: string
  scalingEntity?: string // Entity whose ATK/HP/DEF to use for scaling (defaults to sourceEntity)
  referenceHit?: Hit
  damageFunctionType: DamageFunctionType
  damageType: number
  damageElement: ElementTag
  outputTag: OutputTag
  toughnessDmg?: number
  fixedToughnessDmg?: number // For super break: added without break efficiency multiplier
  directHit: boolean
  recorded?: boolean // Whether to add to combo totals (comboHeal/comboDmg/comboShield). Default true.
  // Common scaling properties (optional for all hit types)
  atkScaling?: number
  hpScaling?: number
  defScaling?: number
  // Hit-specific modifiers
  trueDmgModifier?: number
  tickCoefficient?: number
}

// Crit hits (default for most abilities)
export interface CritHitDefinition extends BaseHitDefinition {
  damageFunctionType: DamageFunctionType.Crit
  beScaling?: number // BE-based ATK scaling
  beCap?: number // Maximum BE value for scaling
  elationAtkScaling?: number // Elation-based ATK scaling
  skillPointsUsed: number
}

export interface DotHitDefinition extends BaseHitDefinition {
  damageFunctionType: DamageFunctionType.Dot
  dotBaseChance: number
  dotSplit?: number
  dotStacks?: number
}

export interface BreakHitDefinition extends BaseHitDefinition {
  damageFunctionType: DamageFunctionType.Break
  elementalBreakScaling?: number
  specialScaling?: number
}

export interface SuperBreakHitDefinition extends BaseHitDefinition {
  damageFunctionType: DamageFunctionType.SuperBreak
  extraSuperBreakModifier?: number
  // A separate extra hit must not reapply the team's existing Super Break multiplier.
  superBreakScalingOverride?: number
}

export interface AdditionalHitDefinition extends BaseHitDefinition {
  damageFunctionType: DamageFunctionType.Additional
  crOverride?: number
  cdOverride?: number
}

export interface HealHitDefinition extends BaseHitDefinition {
  damageFunctionType: DamageFunctionType.Heal
  outputTag: OutputTag.HEAL
  flatHeal?: number
}

export interface ShieldHitDefinition extends BaseHitDefinition {
  damageFunctionType: DamageFunctionType.Shield
  outputTag: OutputTag.SHIELD
  flatShield?: number
}

// HealTally hits - damage based on a referenced heal hit's computed value
export interface HealTallyHitDefinition extends BaseHitDefinition {
  damageFunctionType: DamageFunctionType.HealTally
  healTallyScaling: number // Multiplier for the referenced heal value
  referenceHitOffset: number // Offset from this hit's index to find the reference heal hit (e.g., -1 for previous hit)
}

export interface ElationHitDefinition extends BaseHitDefinition {
  damageFunctionType: DamageFunctionType.Elation
  elationScaling: number // Ability multiplier applied to Elation base damage
  punchlineStacks: number // Number of Punchline stacks for this hit
  minElationOverride?: number // Minimum Elation value - uses max(attacker's Elation, this value) for this hit
}

export interface LinearBuffHitDefinition extends BaseHitDefinition {
  damageFunctionType: DamageFunctionType.Buff
  damageType: DamageTag.None
  outputTag: OutputTag.BUFF
  conversionType: ConversionType.Linear
  buffStat: AKeyValue
  sourceStat: AKeyValue
  includeUnconvertible: boolean
  scaling: number
  flat?: number
}

export interface DiscreteBuffHitDefinition extends BaseHitDefinition {
  damageFunctionType: DamageFunctionType.Buff
  damageType: DamageTag.None
  outputTag: OutputTag.BUFF
  conversionType: ConversionType.Discrete
  buffStat: AKeyValue
  sourceStat: AKeyValue
  includeUnconvertible: boolean
  whenAbove: number
  forEvery: number
  increaseBy: number
  cappedAt: number
}

export type BuffHitDefinition = LinearBuffHitDefinition | DiscreteBuffHitDefinition

// Union type for all hit definitions
export type HitDefinition =
  | CritHitDefinition
  | DotHitDefinition
  | BreakHitDefinition
  | SuperBreakHitDefinition
  | AdditionalHitDefinition
  | HealHitDefinition
  | ShieldHitDefinition
  | HealTallyHitDefinition
  | ElationHitDefinition
  | BuffHitDefinition

// Specialized Hit types (definition + runtime fields)
export type CritHit = CritHitDefinition & HitRuntime
export type DotHit = DotHitDefinition & HitRuntime
export type BreakHit = BreakHitDefinition & HitRuntime
export type SuperBreakHit = SuperBreakHitDefinition & HitRuntime
export type AdditionalHit = AdditionalHitDefinition & HitRuntime
export type HealHit = HealHitDefinition & HitRuntime
export type ShieldHit = ShieldHitDefinition & HitRuntime
export type HealTallyHit = HealTallyHitDefinition & HitRuntime
export type ElationHit = ElationHitDefinition & HitRuntime
export type BuffHit = BuffHitDefinition & HitRuntime

// Union type for all hits (definition + runtime fields)
export type Hit = CritHit | DotHit | BreakHit | SuperBreakHit | AdditionalHit | HealHit | ShieldHit | HealTallyHit | ElationHit | BuffHit

export interface EntityDefinition {
  primary: boolean
  summon: boolean
  memosprite: boolean
  pet?: boolean
  targetMask?: number

  teammate?: boolean

  memoBuffPriority?: boolean

  memoBaseAtkFlat?: number
  memoBaseHpFlat?: number
  memoBaseDefFlat?: number
  memoBaseSpdFlat?: number

  memoBaseAtkScaling?: number
  memoBaseHpScaling?: number
  memoBaseDefScaling?: number
  memoBaseSpdScaling?: number

  // Precomputed base stats (set during entity preparation via precomputeEntityBaseStats)
  // Primary: context.baseXxx, Memosprite: memoBaseXxxScaling * context.baseXxx
  baseAtk?: number
  baseDef?: number
  baseHp?: number
  baseSpd?: number
}
