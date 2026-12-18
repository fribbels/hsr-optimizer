import i18next from 'i18next'
import { translatedLabel } from 'lib/characterPreview/buffsAnalysis/buffUtils'
import { CharacterConditionalsResolver } from 'lib/conditionals/resolver/characterConditionalsResolver'
import { Stats } from 'lib/constants/constants'
import { getAKeyConfig } from 'lib/optimization/engine/config/keys'
import {
  DamageTag,
  ElementTag,
  TargetTag,
} from 'lib/optimization/engine/config/tag'
import { DamageFunctionType as Kind } from 'lib/optimization/engine/damage/damageCalculator'
import { combatAbilities } from 'lib/optimization/rotation/combatBuffOptions'
import { AbilityKind } from 'lib/optimization/rotation/turnAbilityConfig'
import type { OptimizerRequestState } from 'lib/stores/optimizerForm/optimizerFormTypes'
import { uuid } from 'lib/utils/miscUtils'
import {
  type CombatActionModifier,
  type CombatBuff,
  CombatBuffType,
  type CombatStatBuff,
} from 'types/form'

export const t = i18next.getFixedT(null, 'optimizerTab', 'CombatBuffs')
export type Stat = CombatStatBuff['statKey']
export type HitKind = CombatActionModifier['kind']
export const hitFormulas = [Kind.Crit, Kind.Additional, Kind.Dot, Kind.Break, Kind.SuperBreak, Kind.Elation] as const
export const statLabel = (key: Stat) => translatedLabel(key)
export function makeStat(): CombatStatBuff {
  return {
    id: uuid(),
    type: CombatBuffType.StatBuff,
    statKey: 'CD',
    value: 30,
    disabled: false,
    targetTag: TargetTag.FullTeam,
    damageTags: [],
    elementTags: [],
  }
}
export function characterAbilities(
  { characterId, characterEidolon, characterEx }: Pick<OptimizerRequestState, 'characterId' | 'characterEidolon' | 'characterEx'>,
) {
  if (!characterId || characterEidolon == null) return [...combatAbilities]
  const actions = CharacterConditionalsResolver.get({ characterId, characterEidolon, characterEx: characterEx ?? 0 }).actionDeclaration()
  return combatAbilities.filter((ability) => actions.includes(ability))
}
export function makeHit(kind: HitKind = Kind.Crit): CombatActionModifier {
  const common = {
    id: uuid(),
    type: CombatBuffType.ActionModifier as const,
    disabled: false,
    abilities: [AbilityKind.SKILL as const],
    element: ElementTag.Physical,
  }
  switch (kind) {
    case Kind.Crit:
      return { ...common, kind, critScalingStat: Stats.ATK, critScalingValue: 100, critDamageType: [DamageTag.ASSIST] }
    case Kind.Dot:
      return { ...common, kind, atkScaling: 100, dotBaseChance: 100 }
    case Kind.Additional:
      return { ...common, kind, atkScaling: 100, critRate: 50, critDamage: 100 }
    case Kind.Break:
      return { ...common, kind, breakScaling: 100 }
    case Kind.SuperBreak:
      return { ...common, kind, superBreakScaling: 100 }
    case Kind.Elation:
      return { ...common, kind, elationScaling: 30, punchlineStacks: 20 }
  }
}

export function switchHitFormula(buff: CombatActionModifier, kind: HitKind, saved: Partial<Record<HitKind, CombatActionModifier>>): CombatActionModifier {
  return { ...(saved[kind] ?? makeHit(kind)), id: buff.id, disabled: buff.disabled, abilities: buff.abilities, element: buff.element }
}
export function targetName(tag: CombatStatBuff['targetTag']): string {
  switch (tag) {
    case TargetTag.FullTeam:
      return t(($) => $.FullTeam)
    case TargetTag.SingleTarget:
      return t(($) => $.SingleTarget)
    case TargetTag.Pet:
      return t(($) => $.Pet)
    case TargetTag.Summon:
      return t(($) => $.Summon)
    case TargetTag.Memosprite:
      return t(($) => $.Memosprite)
    case TargetTag.SelfAndPet:
      return t(($) => $.SelfAndPet)
    case TargetTag.SelfAndSummon:
      return t(($) => $.SelfAndSummon)
    case TargetTag.SelfAndMemosprite:
      return t(($) => $.SelfAndMemosprite)
  }
}
export function abilityName(ability: CombatActionModifier['abilities'][number]): string {
  switch (ability) {
    case AbilityKind.BASIC:
      return t(($) => $.Basic)
    case AbilityKind.SKILL:
      return t(($) => $.Skill)
    case AbilityKind.ULT:
      return t(($) => $.Ultimate)
    case AbilityKind.FUA:
      return t(($) => $.FollowUp)
    case AbilityKind.DOT:
      return t(($) => $.Dot)
    case AbilityKind.BREAK:
      return t(($) => $.WeaknessBreak)
    case AbilityKind.MEMO_SKILL:
      return t(($) => $.MemoSkill)
    case AbilityKind.MEMO_TALENT:
      return t(($) => $.MemoTalent)
    case AbilityKind.ELATION_SKILL:
      return t(($) => $.ElationSkill)
    case AbilityKind.UNIQUE:
      return t(($) => $.Unique)
  }
}
export function damageName(tag: CombatStatBuff['damageTags'][number]): string {
  switch (tag) {
    case DamageTag.BASIC:
      return t(($) => $.Basic)
    case DamageTag.SKILL:
      return t(($) => $.Skill)
    case DamageTag.ULT:
      return t(($) => $.Ultimate)
    case DamageTag.FUA:
      return t(($) => $.FollowUp)
    case DamageTag.DOT:
      return t(($) => $.Dot)
    case DamageTag.BREAK:
      return t(($) => $.Break)
    case DamageTag.SUPER_BREAK:
      return t(($) => $.SuperBreak)
    case DamageTag.MEMO:
      return t(($) => $.Memosprite)
    case DamageTag.ADDITIONAL:
      return t(($) => $.Additional)
    case DamageTag.ELATION:
      return t(($) => $.Elation)
    case DamageTag.ASSIST:
      return t(($) => $.Assist)
  }
}
export function formulaName(kind: HitKind): string {
  switch (kind) {
    case Kind.Crit:
      return t(($) => $.Crit)
    case Kind.Dot:
      return t(($) => $.Dot)
    case Kind.Additional:
      return t(($) => $.Override)
    case Kind.Break:
      return t(($) => $.Break)
    case Kind.SuperBreak:
      return t(($) => $.SuperBreak)
    case Kind.Elation:
      return t(($) => $.Elation)
  }
}
export function elementName(element: ElementTag) {
  if (element === ElementTag.None) return ''
  const key = ElementTag[element] as Exclude<keyof typeof ElementTag, 'None'>
  return i18next.t(($) => $.Elements[key], { ns: 'common' })
}
export function title(buff: CombatBuff) {
  if (buff.type === CombatBuffType.StatBuff) return statLabel(buff.statKey)
  return [elementName(buff.element), buff.kind === Kind.Crit ? '' : formulaName(buff.kind), t(($) => $.Hit)].filter(Boolean).join(' ')
}
export function detail(buff: CombatBuff) {
  if (buff.type === CombatBuffType.StatBuff) {
    return [targetName(buff.targetTag), buff.damageTags.map(damageName).join(' / '), buff.elementTags.map(elementName).join(' / ')].filter(Boolean).join(' · ')
  }
  return [
    buff.abilities.map(abilityName).join(' / ') || t(($) => $.AllAbilities),
    buff.kind === Kind.Crit ? buff.critDamageType.map(damageName).join(' / ') : '',
  ].filter(Boolean).join(' · ')
}
export function amountField(buff: CombatBuff) {
  if (buff.type === CombatBuffType.StatBuff) {
    return { value: buff.value, unit: getAKeyConfig(buff.statKey).flat ? '' : '%', extra: '', update: (value: number) => ({ ...buff, value }) }
  }
  const field = hitAmountField(buff)
  return {
    value: field.value,
    unit: '%',
    get extra() {
      return field.extra
    },
    update: field.update,
  }
}

type HitAmountField = { value: number, label: string, extra: string, update: (value: number) => CombatActionModifier }

export function hitAmountField(buff: CombatActionModifier): HitAmountField {
  switch (buff.kind) {
    case Kind.Crit:
      return {
        value: buff.critScalingValue,
        get label() {
          return t(($) => $.Multiplier)
        },
        extra: buff.critScalingStat,
        update: (critScalingValue) => ({ ...buff, critScalingValue }),
      }
    case Kind.Break:
      return {
        value: buff.breakScaling,
        get label() {
          return t(($) => $.BreakScaling)
        },
        extra: '',
        update: (breakScaling) => ({ ...buff, breakScaling }),
      }
    case Kind.Elation:
      return {
        value: buff.elationScaling,
        get label() {
          return t(($) => $.ElationScaling)
        },
        get extra() {
          return t(($) => $.StackCount, { count: buff.punchlineStacks })
        },
        update: (elationScaling) => ({ ...buff, elationScaling }),
      }
    case Kind.SuperBreak:
      return {
        value: buff.superBreakScaling,
        get label() {
          return t(($) => $.SuperScaling)
        },
        extra: '',
        update: (superBreakScaling) => ({ ...buff, superBreakScaling }),
      }
    case Kind.Additional:
    case Kind.Dot:
      return {
        value: buff.atkScaling,
        get label() {
          return t(($) => $.AtkMultiplier)
        },
        extra: Stats.ATK,
        update: (atkScaling) => ({ ...buff, atkScaling }),
      }
  }
}
export function amount(buff: CombatBuff) {
  const { value, unit, extra } = amountField(buff)
  return (buff.type === CombatBuffType.StatBuff && value > 0 ? '+' : '') + value + unit + (extra ? ' ' + extra : '')
}
export function validEffect(buff: CombatBuff): boolean {
  const { value } = amountField(buff)
  if (!Number.isFinite(value)) return false
  if (buff.type === CombatBuffType.StatBuff) return value !== 0
  if (value <= 0) return false
  switch (buff.kind) {
    case Kind.Crit:
      return buff.critDamageType.length > 0
    case Kind.Elation:
      return Number.isSafeInteger(buff.punchlineStacks) && buff.punchlineStacks >= 0
    case Kind.Dot:
      return Number.isFinite(buff.dotBaseChance) && buff.dotBaseChance >= 0
    case Kind.Additional:
      return Number.isFinite(buff.critDamage) && buff.critDamage >= 0 && buff.critRate >= 0 && buff.critRate <= 100
    case Kind.Break:
    case Kind.SuperBreak:
      return true
  }
}
