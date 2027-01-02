import type { TFunction } from 'i18next'
import { OutputTag } from 'lib/optimization/engine/config/tag'
import type Resources from 'types/resources'

export enum Operator {
  ADD,
  SET,
  MULTIPLY,
  MULTIPLICATIVE_COMPLEMENT,
  MULTIPLICATIVE_BOOST,
}

type StatLabelTranslators = {
  common: TFunction<'common'>,
  stats: TFunction<'optimizerTab', 'ExpandedDataPanel.BuffsAnalysisDisplay.Stats'>,
}

export type StatLabel = (t: StatLabelTranslators) => string

export interface StatConfigEntry {
  hit?: boolean
  flat?: boolean
  bool?: boolean
  default?: number
  label: StatLabel
  buffOperator?: Operator
  buffOutputs?: OutputTag
}

type StatTranslations = Resources['optimizerTab']['ExpandedDataPanel']['BuffsAnalysisDisplay']['Stats']

function commonReadableStat(stat: keyof Resources['common']['ReadableStats']): StatLabel {
  return ({ common }) => common(($) => $.ReadableStats[stat])
}

function optimizerTabMisc(stat: keyof StatTranslations['Misc']): StatLabel {
  return ({ stats }) => stats(($) => $.Misc[stat])
}

function optimizerTabCompositeSuffix(stat: keyof StatTranslations['CompositeLabels']['Suffix']): StatLabel {
  return ({ stats }) => stats(($) => $.CompositeLabels.Suffix[stat])
}

function optimizerTabUnconvertible(stat: keyof Resources['common']['Stats']): StatLabel {
  return ({ stats }) => stats(($) => $.Unconvertible, { stat })
}

function optimizerTabDmgBoost(element: keyof Resources['gameData']['Elements']): StatLabel {
  return ({ stats }) => stats(($) => $.ElementalDmgBoost, { element })
}

export function getBoostLabel(outputTags?: OutputTag): StatLabel {
  if (outputTags === OutputTag.SHIELD) return optimizerTabMisc('Shield boost')
  if (outputTags === OutputTag.HEAL) return commonReadableStat('Outgoing Healing Boost')
  return optimizerTabCompositeSuffix('DMG Boost')
}

export function supportsElementFilter({ hit, buffOutputs = OutputTag.DAMAGE }: StatConfigEntry) {
  return !!hit && (buffOutputs & OutputTag.DAMAGE) !== 0
}

const SCALING_OUTPUTS = OutputTag.DAMAGE | OutputTag.HEAL | OutputTag.SHIELD

export const newStatsConfig = {
  // ================ Hit Stats ================

  HP_P: { label: commonReadableStat('HP%') },
  ATK_P: { label: commonReadableStat('ATK%') },
  DEF_P: { label: commonReadableStat('DEF%') },
  SPD_P: { label: commonReadableStat('SPD%') },
  HP: { hit: true, flat: true, label: commonReadableStat('HP'), buffOutputs: SCALING_OUTPUTS },
  ATK: { hit: true, flat: true, label: commonReadableStat('ATK'), buffOutputs: SCALING_OUTPUTS },
  DEF: { hit: true, flat: true, label: commonReadableStat('DEF'), buffOutputs: SCALING_OUTPUTS },
  SPD: { hit: true, flat: true, default: 0.0001, label: commonReadableStat('SPD') },
  CR: { hit: true, label: commonReadableStat('CRIT Rate') },
  CD: { hit: true, label: commonReadableStat('CRIT DMG') },
  EHR: { hit: true, label: commonReadableStat('Effect Hit Rate') },
  RES: { hit: true, label: commonReadableStat('Effect RES') },
  BE: { hit: true, label: commonReadableStat('Break Effect') },
  ERR: { hit: true, label: commonReadableStat('Energy Regeneration Rate') },
  OHB: { hit: true, label: commonReadableStat('Outgoing Healing Boost'), buffOutputs: OutputTag.HEAL },

  BOOST: { hit: true, label: optimizerTabCompositeSuffix('DMG Boost') },

  VULNERABILITY: { hit: true, label: optimizerTabCompositeSuffix('Vulnerability') },
  RES_PEN: { hit: true, label: optimizerTabCompositeSuffix('RES PEN') },
  DEF_PEN: { hit: true, label: optimizerTabCompositeSuffix('DEF PEN') },
  BREAK_EFFICIENCY_BOOST: { hit: true, label: optimizerTabCompositeSuffix('Break Efficiency boost') },
  FINAL_DMG_BOOST: { hit: true, label: optimizerTabCompositeSuffix('Final DMG multiplier'), buffOperator: Operator.MULTIPLICATIVE_BOOST },
  TRUE_DMG_MODIFIER: { hit: true, label: optimizerTabCompositeSuffix('True DMG multiplier') },

  // ================ Action Stats ================

  PHYSICAL_DMG_BOOST: { label: optimizerTabDmgBoost('Physical') },
  FIRE_DMG_BOOST: { label: optimizerTabDmgBoost('Fire') },
  ICE_DMG_BOOST: { label: optimizerTabDmgBoost('Ice') },
  LIGHTNING_DMG_BOOST: { label: optimizerTabDmgBoost('Thunder') },
  WIND_DMG_BOOST: { label: optimizerTabDmgBoost('Wind') },
  QUANTUM_DMG_BOOST: { label: optimizerTabDmgBoost('Quantum') },
  IMAGINARY_DMG_BOOST: { label: optimizerTabDmgBoost('Imaginary') },

  ELATION: { label: optimizerTabMisc('Elation') },
  MERRYMAKING: { label: optimizerTabMisc('Merrymaking') },

  // Secondary conversions
  UNCONVERTIBLE_HP_BUFF: { flat: true, label: optimizerTabUnconvertible('HP') },
  UNCONVERTIBLE_ATK_BUFF: { flat: true, label: optimizerTabUnconvertible('ATK') },
  UNCONVERTIBLE_DEF_BUFF: { flat: true, label: optimizerTabUnconvertible('DEF') },
  UNCONVERTIBLE_SPD_BUFF: { flat: true, label: optimizerTabUnconvertible('SPD') },
  UNCONVERTIBLE_CR_BUFF: { label: optimizerTabUnconvertible('CRIT Rate') },
  UNCONVERTIBLE_CD_BUFF: { label: optimizerTabUnconvertible('CRIT DMG') },
  UNCONVERTIBLE_EHR_BUFF: { label: optimizerTabUnconvertible('Effect Hit Rate') },
  UNCONVERTIBLE_BE_BUFF: { label: optimizerTabUnconvertible('Break Effect') },
  UNCONVERTIBLE_OHB_BUFF: { label: optimizerTabUnconvertible('Outgoing Healing Boost') },
  UNCONVERTIBLE_RES_BUFF: { label: optimizerTabUnconvertible('Effect RES') },
  UNCONVERTIBLE_ERR_BUFF: { label: optimizerTabUnconvertible('Energy Regeneration Rate') },
  UNCONVERTIBLE_ELATION_BUFF: { label: optimizerTabUnconvertible('Elation') },

  // EHP
  DMG_RED: { label: optimizerTabMisc('DMG reduction'), buffOperator: Operator.MULTIPLICATIVE_COMPLEMENT }, // Dmg reduction for EHP calcs - defaults to 0 (no reduction)
  EHP: { flat: true, label: optimizerTabMisc('Effective HP') },

  EFFECT_RES_PEN: { label: optimizerTabMisc('Effect RES PEN') },

  CR_BOOST: { label: optimizerTabCompositeSuffix('Crit Rate boost') },
  CD_BOOST: { label: optimizerTabCompositeSuffix('Crit DMG boost') },

  SUPER_BREAK_MODIFIER: { label: optimizerTabCompositeSuffix('Super Break multiplier') },
} satisfies Record<string, StatConfigEntry>

export const STATS_LENGTH = Object.values(newStatsConfig).length
