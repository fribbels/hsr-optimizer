export enum DamageTag {
  None = 0,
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

export enum ElementTag {
  None = 0,
  Physical = 1,
  Fire = 2,
  Ice = 4,
  Lightning = 8,
  Wind = 16,
  Quantum = 32,
  Imaginary = 64,
}

export const elementalBreakScaling = {
  [ElementTag.None]: 1.0,
  [ElementTag.Physical]: 2.0,
  [ElementTag.Fire]: 2.0,
  [ElementTag.Ice]: 1.0,
  [ElementTag.Lightning]: 1.0,
  [ElementTag.Wind]: 1.5,
  [ElementTag.Quantum]: 0.5,
  [ElementTag.Imaginary]: 0.5,
}

export enum TargetTag {
  None = 0,

  // Atomic entity flags
  Self = 1,
  Pet = 2,
  Memosprite = 4,
  Summon = 8,
  FullTeam = 16,
  SingleTarget = 32,

  // Composed
  SelfAndPet = Self | Pet,
  SelfAndMemosprite = Self | Pet | Memosprite,
  SelfAndSummon = Self | Summon,
}

export function computeTargetMask(entity: { primary: boolean, pet?: boolean, memosprite: boolean, summon: boolean }): number {
  return (entity.primary ? TargetTag.Self : 0)
    | (entity.pet ? TargetTag.Pet : 0)
    | (entity.memosprite ? TargetTag.Memosprite : 0)
    | (entity.summon ? TargetTag.Summon : 0)
}

export const SELF_ENTITY_INDEX = 0

export const DAMAGE_TAG_FLAGS = Object.values(DamageTag)
  .filter((tag): tag is Exclude<DamageTag, DamageTag.None> => typeof tag === 'number' && tag > 0)
  .sort((a, b) => a - b)

export const ALL_DAMAGE_TAGS = DAMAGE_TAG_FLAGS.reduce<number>((mask, tag) => mask | tag, 0)

export const ALL_ELEMENT_TAGS = Object.values(ElementTag)
  .filter((v): v is number => typeof v === 'number')
  .reduce((acc, val) => acc | val, 0)

// OutputTag classifies what a hit produces (damage, heal, or shield)
// When no outputType is specified on a buff, it defaults to DAMAGE
export enum OutputTag {
  DAMAGE = 1,
  HEAL = 2,
  SHIELD = 4,
  BUFF = 8,
}

// DirectnessTag classifies whether an action is "direct" (player-initiated attacks)
// or "indirect" (automatic damage like DOT/Break).
export enum DirectnessTag {
  Direct = 1, // Actions where primaryHit.directHit === true
  Indirect = 2, // Actions where primaryHit.directHit === false
}

export const ALL_DIRECTNESS_TAGS = Object.values(DirectnessTag)
  .filter((v): v is number => typeof v === 'number')
  .reduce((acc, val) => acc | val, 0)
