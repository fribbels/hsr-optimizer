import { translatedLabel } from 'lib/characterPreview/buffsAnalysis/buffUtils'
import { CharacterConditionalsResolver } from 'lib/conditionals/resolver/characterConditionalsResolver'
import { Stats } from 'lib/constants/constants'
import {
  AKeyName,
  getAKeyConfig,
} from 'lib/optimization/engine/config/keys'
import {
  DamageTag,
  ElementTag,
  TargetTag,
} from 'lib/optimization/engine/config/tag'
import { DamageFunctionType as Kind } from 'lib/optimization/engine/damage/damageCalculator'
import {
  type CombatDamageType,
  combatStatFilters,
  type CombatTarget,
} from 'lib/optimization/rotation/combatBuffOptions'
import type { CombatStatKey } from 'lib/optimization/rotation/combatStatKey'
import {
  AbilityKind,
  ALL_ABILITIES,
} from 'lib/optimization/rotation/turnAbilityConfig'
import type { OptimizerRequestState } from 'lib/stores/optimizerForm/optimizerFormTypes'
import { useOptimizerRequestStore } from 'lib/stores/optimizerForm/useOptimizerRequestStore'
import { decodeDamageTypeLabel } from 'lib/tabs/tabOptimizer/analysis/damageSplitsExtractor'
import {
  getAbilityLabel,
  getUniqueAbilityName,
} from 'lib/utils/displayUtils'
import { tNs } from 'lib/utils/i18nUtils'
import { uuid } from 'lib/utils/miscUtils'
import {
  type CombatActionModifier,
  type CombatActionModifierCommon,
  type CombatBuff,
  type CombatBuffGroup,
  CombatBuffType,
  type CombatStatBuff,
} from 'types/form'

export const t = tNs('optimizerTab', 'CombatBuffs')
export const tCommon = tNs('common')
const tOptimizer = tNs('optimizerTab')
export const tHit = tNs('optimizerTab', 'ExpandedDataPanel.BuffsAnalysisDisplay.HitDefinition')

export const hitFormulas = [Kind.Crit, Kind.Additional, Kind.Dot, Kind.Break, Kind.SuperBreak, Kind.Elation] as const
export type HitKind = typeof hitFormulas[number]

export function makeStat(): CombatStatBuff {
  return {
    id: uuid(),
    type: CombatBuffType.StatBuff,
    statKey: AKeyName.CD,
    value: 30,
    disabled: false,
    targetTag: TargetTag.FullTeam,
    damageTags: [],
    elementTags: [],
  }
}

export function switchStat(buff: CombatStatBuff, statKey: CombatStatKey): CombatStatBuff {
  const filters = combatStatFilters(statKey)
  return {
    ...buff,
    statKey,
    damageTags: filters.damageTypes ? buff.damageTags : [],
    elementTags: filters.elements ? buff.elementTags : [],
  }
}

export function characterAbilities(
  { characterId, characterEidolon, characterEx }: Pick<OptimizerRequestState, 'characterId' | 'characterEidolon' | 'characterEx'>,
) {
  if (!characterId || characterEidolon == null) return ALL_ABILITIES
  return CharacterConditionalsResolver.get({ characterId, characterEidolon, characterEx: characterEx ?? 0 }).actionDeclaration()
}

export function makeHit(kind: HitKind = Kind.Crit): CombatActionModifier {
  const common: CombatActionModifierCommon = {
    id: uuid(),
    type: CombatBuffType.ActionModifier,
    disabled: false,
    abilities: [AbilityKind.SKILL],
    element: ElementTag.Physical,
  }
  switch (kind) {
    case Kind.Crit:
      return {
        ...common,
        kind,
        critScalingStat: Stats.ATK,
        critScalingValue: 100,
        critDamageType: [DamageTag.ASSIST],
      }
    case Kind.Dot:
      return { ...common, kind, atkScaling: 100, dotBaseChance: 100 }
    case Kind.Additional:
      return {
        ...common,
        kind,
        atkScaling: 100,
        critRate: 50,
        critDamage: 100,
      }
    case Kind.Break:
      return { ...common, kind, breakScaling: 100 }
    case Kind.SuperBreak:
      return { ...common, kind, superBreakScaling: 100 }
    case Kind.Elation:
      return { ...common, kind, elationScaling: 30, punchlineStacks: 20 }
  }
}

export function switchHitFormula(buff: CombatActionModifier, kind: HitKind, saved: Partial<Record<HitKind, CombatActionModifier>>): CombatActionModifier {
  return {
    ...(saved[kind] ?? makeHit(kind)),
    id: buff.id,
    disabled: buff.disabled,
    abilities: buff.abilities,
    element: buff.element,
  }
}

export function targetName(tag: CombatTarget): string {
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
      return tOptimizer(($) => $.ExpandedDataPanel.BuffsAnalysisDisplay.Stats.Misc.Memosprite)
    case TargetTag.SelfAndPet:
      return withCharacter(TargetTag.Pet)
    case TargetTag.SelfAndSummon:
      return withCharacter(TargetTag.Summon)
    case TargetTag.SelfAndMemosprite:
      return withCharacter(TargetTag.Memosprite)
  }
}

function withCharacter(tag: TargetTag.Pet | TargetTag.Summon | TargetTag.Memosprite) {
  return `${tOptimizer(($) => $.CharacterSelector.Character)} + ${targetName(tag)}`
}

const shortSuperBreak = 'S.Break'

export function damageName(tag: CombatDamageType): string {
  if (tag === DamageTag.ASSIST) return t(($) => $.Assist)
  if (tag === DamageTag.SUPER_BREAK) return tOptimizer(($) => $.ExpandedDataPanel.BuffsAnalysisDisplay.DamageFunctions[shortSuperBreak])
  return decodeDamageTypeLabel(tag, tOptimizer)
}

const formulaLabels = {
  [Kind.Dot]: 'DoT',
  [Kind.Break]: 'Break',
  [Kind.SuperBreak]: 'Super Break',
  [Kind.Elation]: 'Elation',
} as const

export function formulaName(kind: HitKind): string {
  if (kind === Kind.Crit) return t(($) => $.Crit)
  if (kind === Kind.Additional) return t(($) => $.Override)
  return tOptimizer(($) => $.ExpandedDataPanel.DamageSplits.Legend[formulaLabels[kind]])
}

export function elementName(element: ElementTag) {
  if (element === ElementTag.None) return ''
  const key = ElementTag[element] as Exclude<keyof typeof ElementTag, 'None'>
  return tCommon(($) => $.Elements[key])
}

export function groupLabel(group: CombatBuffGroup) {
  return group.name || t(($) => $.Group)
}

export function buffTitle(buff: CombatBuff) {
  if (buff.type === CombatBuffType.StatBuff) return translatedLabel(buff.statKey)
  return [elementName(buff.element), formulaName(buff.kind)].filter(Boolean).join(' · ')
}

export function abilityLabel(ability: AbilityKind) {
  const uniqueName = ability === AbilityKind.UNIQUE ? getUniqueAbilityName(tCommon, useOptimizerRequestStore.getState().characterId) : undefined
  return getAbilityLabel(ability, tOptimizer, uniqueName)
}

export function buffDetail(buff: CombatBuff) {
  if (buff.type === CombatBuffType.StatBuff) {
    const damageTypes = buff.damageTags.map(damageName).join(' / ')
    const elements = buff.elementTags.map(elementName).join(' / ')
    return [targetName(buff.targetTag), damageTypes, elements].filter(Boolean).join(' · ')
  }
  return [
    buff.abilities.map(abilityLabel).join(' / ') || t(($) => $.AllAbilities),
    buff.kind === Kind.Crit ? buff.critDamageType.map(damageName).join(' / ') : '',
  ].filter(Boolean).join(' → ')
}

export function amountField(buff: CombatBuff) {
  if (buff.type === CombatBuffType.StatBuff) {
    return {
      value: buff.value,
      unit: getAKeyConfig(buff.statKey).flat ? '' : '%',
      update: (value: number) => ({ ...buff, value }),
    }
  }
  return { ...hitAmountField(buff), unit: '%' }
}

type HitAmountField = { value: number, update: (value: number) => CombatActionModifier }

export function hitAmountField(buff: CombatActionModifier): HitAmountField {
  switch (buff.kind) {
    case Kind.Crit:
      return {
        value: buff.critScalingValue,
        update: (critScalingValue) => ({ ...buff, critScalingValue }),
      }
    case Kind.Break:
      return {
        value: buff.breakScaling,
        update: (breakScaling) => ({ ...buff, breakScaling }),
      }
    case Kind.Elation:
      return {
        value: buff.elationScaling,
        update: (elationScaling) => ({ ...buff, elationScaling }),
      }
    case Kind.SuperBreak:
      return {
        value: buff.superBreakScaling,
        update: (superBreakScaling) => ({ ...buff, superBreakScaling }),
      }
    case Kind.Additional:
    case Kind.Dot:
      return {
        value: buff.atkScaling,
        update: (atkScaling) => ({ ...buff, atkScaling }),
      }
  }
}
