// @vitest-environment jsdom
import { March7th } from 'lib/conditionals/character/1000/March7th'
import { Lingsha } from 'lib/conditionals/character/1200/Lingsha'
import { generateContext } from 'lib/optimization/context/calculateContext'
import { AKeyNames } from 'lib/optimization/engine/config/keys'
import {
  DamageTag,
  ElementTag,
} from 'lib/optimization/engine/config/tag'
import {
  DamageFunctionType as Kind,
  getDamageFunction,
  SuperBreakDamageFunction,
} from 'lib/optimization/engine/damage/damageCalculator'
import { validEffect } from 'lib/optimization/rotation/combatBuffFields'
import {
  combatStatFilters,
  combatStatGroups,
} from 'lib/optimization/rotation/combatBuffOptions'
import { AbilityKind } from 'lib/optimization/rotation/turnAbilityConfig'
import { generateFullDefaultForm } from 'lib/simulations/utils/benchmarkForm'
import { Metadata } from 'lib/state/metadataInitializer'
import { parseClipboardItem } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/clipboard'
import {
  amountField,
  characterAbilities,
  hitAmountField,
  hitFormulas,
  makeHit,
  makeStat,
  switchHitFormula,
  switchStat,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import {
  type CombatBuffGroup,
  CombatBuffType,
  type CombatStatBuff,
} from 'types/form'
import {
  describe,
  expect,
  test,
} from 'vitest'

Metadata.initialize()

test('the stat picker offers every buffable stat exactly once', () => {
  const expected = AKeyNames.filter((key) => key !== 'EHP')
  expect(combatStatGroups.flat().toSorted()).toEqual(expected.toSorted())
})

const kinds = [Kind.Crit, Kind.Additional, Kind.Dot, Kind.Break, Kind.SuperBreak, Kind.Elation] as const

function makeGroup(): CombatBuffGroup {
  return {
    type: CombatBuffType.Group,
    name: 'Effects',
    id: 'group',
    disabled: false,
    buffs: [makeStat(), ...kinds.map((kind) => ({ ...makeHit(kind), element: ElementTag.None }))],
  }
}

describe('extra combat buffs', () => {
  test('switching stats keeps only the filters offered by the new stat', () => {
    const buff: CombatStatBuff = { ...makeStat(), damageTags: [DamageTag.SKILL], elementTags: [ElementTag.Fire] }
    expect(switchStat(buff, 'ATK')).toEqual({ ...buff, statKey: 'ATK' })
    expect(switchStat(buff, 'OHB')).toEqual({ ...buff, statKey: 'OHB', elementTags: [] })
    for (const key of ['SPD', 'RES', 'ERR', 'ATK_P'] as const) {
      expect(combatStatFilters(key)).toEqual({ damageTypes: false, elements: false })
      expect(switchStat(buff, key)).toEqual({ ...buff, statKey: key, damageTags: [], elementTags: [] })
    }
  })

  test('offers March’s Skill shield and distinguishes Lingsha’s Skill damage and healing', () => {
    const march = characterAbilities({ characterId: March7th.id, characterEidolon: 0, characterEx: 0 })
    expect(march).toContain(AbilityKind.SKILL_SHIELD)
    expect(march).not.toContain(AbilityKind.SKILL)

    const lingsha = characterAbilities({ characterId: Lingsha.id, characterEidolon: 0, characterEx: 0 })
    expect(lingsha).toContain(AbilityKind.SKILL)
    expect(lingsha).toContain(AbilityKind.SKILL_HEAL)
    for (const ability of [AbilityKind.SKILL_SHIELD, AbilityKind.SKILL_HEAL]) {
      const hit = { ...makeHit(), abilities: [ability] }
      expect(parseClipboardItem(hit)).toMatchObject({ abilities: [ability] })
    }
  })

  test('offers the six formulas in the approved order', () => {
    expect(hitFormulas).toEqual(kinds)
  })

  test.each(
    [
      [Kind.Crit, 'critScalingValue', 100],
      [Kind.Additional, 'atkScaling', 100],
      [Kind.Dot, 'atkScaling', 100],
      [Kind.Break, 'breakScaling', 100],
      [Kind.SuperBreak, 'superBreakScaling', 100],
      [Kind.Elation, 'elationScaling', 30],
    ] as const,
  )('updates the same primary value in the editor and row for formula %s', (kind, key, initial) => {
    const original = Object.freeze({ ...makeHit(kind), abilities: [], element: ElementTag.None })
    const field = hitAmountField(original)
    const row = amountField(original)
    expect(field.value).toBe(initial)
    expect(row.value).toBe(field.value)
    expect(row.unit).toBe('%')
    expect(field.update(12.5)).toEqual({ ...original, [key]: 12.5 })
    expect(row.update(12.5)).toEqual(field.update(12.5))
    expect(validEffect(field.update(12.5))).toBe(true)
    expect(validEffect(field.update(Infinity))).toBe(false)
    expect(validEffect(field.update(0))).toBe(false)
  })

  test('keeps formula-specific values and takes shared fields from the current draft', () => {
    const crit = hitAmountField(makeHit(Kind.Crit)).update(44.5)
    const elation = switchHitFormula(crit, Kind.Elation, {})
    const revised = { ...hitAmountField(elation).update(25), abilities: [], element: ElementTag.None, disabled: true }
    const restored = switchHitFormula(revised, Kind.Crit, { [Kind.Crit]: crit })
    expect(restored).toEqual({ ...crit, abilities: [], element: ElementTag.None, disabled: true })
    expect(switchHitFormula(restored, Kind.Elation, { [Kind.Elation]: revised })).toEqual(revised)
  })

  test('allows signed fractional stat amounts and rejects zero and nonfinite amounts', () => {
    const flat = { ...makeStat(), statKey: 'ATK' as const }
    expect(amountField(flat).unit).toBe('')
    expect(amountField(makeStat()).unit).toBe('%')
    expect(validEffect({ ...flat, value: -4.5 })).toBe(true)
    expect(validEffect({ ...flat, value: 0 })).toBe(false)
    expect(validEffect({ ...flat, value: NaN })).toBe(false)
  })

  test('keeps damage reduction below 100% at CPU and GPU precision', () => {
    const reduction = { ...makeStat(), statKey: 'DMG_RED' as const }
    expect(validEffect({ ...reduction, value: -10 })).toBe(true)
    expect(validEffect({ ...reduction, value: 99.9 })).toBe(true)
    expect(validEffect({ ...reduction, value: 99.999999 })).toBe(false)
    expect(validEffect({ ...reduction, value: 100 })).toBe(false)
    expect(validEffect({ ...reduction, value: 120 })).toBe(false)
    expect(validEffect({ ...makeStat(), statKey: 'CD', value: 120 })).toBe(true)
  })

  test('builds real extra hits only for matching abilities and enabled groups', () => {
    const form = generateFullDefaultForm('1102', '23000', 0, 1)
    const group = makeGroup()
    group.buffs = kinds.map((kind) => ({ ...makeHit(kind), abilities: [AbilityKind.BASIC] }))
    group.buffs.push({ ...makeHit(Kind.Dot), abilities: [], disabled: true })
    form.combatBuffs = [{ ...makeStat(), statKey: 'ATK', value: 1000 }, group, { ...group, id: 'disabled', disabled: true }]
    const context = generateContext(form)
    const basic = context.defaultActions.find((action) => action.actionType === AbilityKind.BASIC)!
    const hits = basic.hits!
    expect(hits.slice(1).map((hit) => hit.damageFunctionType)).toEqual(kinds)
    expect(hits[2]).toMatchObject({ atkScaling: 1, crOverride: 0.5, cdOverride: 1 })
    expect(hits[3]).toMatchObject({ atkScaling: 1, dotBaseChance: 1 })
    expect(hits[4].damageElement).toBe(ElementTag.Physical)
    expect(hits[5].referenceHit).toBe(hits[0])
    expect(hits[5]).toMatchObject({ superBreakScalingOverride: 1 })
    kinds.forEach((kind, i) => {
      const damage = getDamageFunction(kind)
      expect(damage.apply(basic.precomputedStats, basic, i + 1, context), Kind[kind]).toBeGreaterThan(0)
      expect(damage.wgsl(basic, i + 1, context)).not.toMatch(/undefined|NaN/)
    })
    expect(SuperBreakDamageFunction.wgsl(basic, 5, context)).toContain('let superBreakModMulti = 1.0;')
    const weaknessBreak = context.defaultActions.find((action) => action.actionType === AbilityKind.BREAK)!
    expect(weaknessBreak.hits!.map((hit) => hit.damageFunctionType)).toEqual([Kind.Break])
  })
})
