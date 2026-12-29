// @vitest-environment jsdom
import { March7th } from 'lib/conditionals/character/1000/March7th'
import { Lingsha } from 'lib/conditionals/character/1200/Lingsha'
import { FireflyB1 } from 'lib/conditionals/character/1300/FireflyB1'
import { Robin } from 'lib/conditionals/character/1300/Robin'
import { TheDahlia } from 'lib/conditionals/character/1300/TheDahlia'
import { Castorice } from 'lib/conditionals/character/1400/Castorice'
import { Hyacine } from 'lib/conditionals/character/1400/Hyacine'
import { Sparxie } from 'lib/conditionals/character/1500/Sparxie'
import {
  TrailblazerPreservationCaelus,
  TrailblazerPreservationStelle,
} from 'lib/conditionals/character/8000/TrailblazerPreservation'
import { Stats } from 'lib/constants/constants'
import { containerGetValue } from 'lib/gpu/injection/injectUtils'
import { generateContext } from 'lib/optimization/context/calculateContext'
import {
  AKey,
  HKey,
} from 'lib/optimization/engine/config/keys'
import {
  DAMAGE_TAG_FLAGS,
  DamageTag,
  ElementTag,
  TargetTag,
} from 'lib/optimization/engine/config/tag'
import { ComputedStatsContainer } from 'lib/optimization/engine/container/computedStatsContainer'
import {
  DamageFunctionType as Kind,
  getDamageFunction,
} from 'lib/optimization/engine/damage/damageCalculator'
import {
  type CombatDamageType,
  combatElements,
} from 'lib/optimization/rotation/combatBuffOptions'
import type { CombatStatKey } from 'lib/optimization/rotation/combatStatKey'
import { ComboType } from 'lib/optimization/rotation/comboType'
import {
  AbilityKind,
  DEFAULT_BASIC,
  NULL_TURN_ABILITY_NAME,
} from 'lib/optimization/rotation/turnAbilityConfig'
import { generateFullDefaultForm } from 'lib/simulations/utils/benchmarkForm'
import { Metadata } from 'lib/state/metadataInitializer'
import {
  type CombatActionModifier,
  type CombatActionModifierCommon,
  type CombatBuff,
  type CombatBuffGroup,
  type CombatBuffItem,
  CombatBuffType,
  type CombatStatBuff,
} from 'types/form'
import type {
  OptimizerAction,
  OptimizerContext,
} from 'types/optimizer'
import {
  beforeAll,
  describe,
  expect,
  test,
} from 'vitest'

beforeAll(() => {
  Metadata.initialize()
})

function stat(statKey: CombatStatKey, value: number, overrides: Partial<CombatStatBuff> = {}): CombatStatBuff {
  return {
    type: CombatBuffType.StatBuff,
    id: statKey,
    disabled: false,
    statKey,
    value,
    targetTag: TargetTag.FullTeam,
    damageTags: [],
    elementTags: [],
    ...overrides,
  }
}

function group(id: string, buffs: CombatBuff[], disabled = false): CombatBuffGroup {
  return { type: CombatBuffType.Group, id, name: id, buffs, disabled }
}

const basicModifier: Omit<CombatActionModifierCommon, 'id'> = {
  type: CombatBuffType.ActionModifier,
  disabled: false,
  element: ElementTag.None,
  abilities: [AbilityKind.BASIC],
}

const crit: CombatActionModifier = {
  ...basicModifier,
  id: 'crit',
  kind: Kind.Crit,
  element: ElementTag.Quantum,
  critDamageType: [DamageTag.BASIC],
  critScalingStat: Stats.ATK,
  critScalingValue: 150,
}

function seeleContext(...combatBuffs: CombatBuffItem[]) {
  const form = generateFullDefaultForm('1102', '23000', 0, 1)
  return generateContext({
    ...form,
    combatBuffs,
    comboType: ComboType.ADVANCED,
    comboTurnAbilities: [NULL_TURN_ABILITY_NAME, DEFAULT_BASIC],
    enemyLevel: 80,
    enemyMaxToughness: 120,
    enemyElementalWeak: true,
    enemyWeaknessBroken: false,
  })
}

function defaultAction(context: OptimizerContext, ability: AbilityKind) {
  const action = context.defaultActions.find((action) => action.actionType === ability)
  if (!action) throw new Error(`Missing default action ${ability}`)
  return action
}

function evaluate(context: OptimizerContext, action: OptimizerAction, index: number) {
  const hit = action.hits![index]
  const formula = getDamageFunction(hit.damageFunctionType)
  const damage = formula.apply(action.precomputedStats, action, index, context)
  const shader = formula.wgsl(action, index, context)
  expect(Number.isFinite(damage), Kind[hit.damageFunctionType]).toBe(true)
  expect(shader).not.toMatch(/undefined|NaN/)
  return { hit, damage, shader }
}

describe('extra combat stat buffs', () => {
  test('preserves the 18 additive legacy values on both primary and memo entities', () => {
    const entries = [
      ['ATK', 300, 300],
      ['ATK_P', 14, 0.14],
      ['HP', 200, 200],
      ['HP_P', 25, 0.25],
      ['DEF', 100, 100],
      ['DEF_P', 30, 0.3],
      ['CR', 7, 0.07],
      ['CD', 29, 0.29],
      ['SPD', 8, 8],
      ['SPD_P', 5, 0.05],
      ['BE', 40, 0.4],
      ['BOOST', 50, 0.5],
      ['DEF_PEN', 10, 0.1],
      ['RES_PEN', 20, 0.2],
      ['EFFECT_RES_PEN', 12, 0.12],
      ['VULNERABILITY', 15, 0.15],
      ['BREAK_EFFICIENCY_BOOST', 25, 0.25],
      ['EHR', 16, 0.16],
    ] as const satisfies readonly (readonly [CombatStatKey, number, number])[]
    const form = generateFullDefaultForm(Castorice.id, Castorice.defaultLightCone, 0, 1)
    const baseline = defaultAction(generateContext(form), AbilityKind.BASIC)
    const buffed = defaultAction(generateContext({ ...form, combatBuffs: entries.map(([key, value]) => stat(key, value)) }), AbilityKind.BASIC)

    expect(buffed.config.entitiesArray).toHaveLength(2)
    for (const [key, , added] of entries) {
      for (const entityIndex of [0, 1]) {
        const before = baseline.precomputedStats.getActionValueByIndex(AKey[key], entityIndex)
        expect(buffed.precomputedStats.getActionValueByIndex(AKey[key], entityIndex), key).toBeCloseTo(before + added, 10)
      }
    }
  })

  test('applies only enabled stats, preserves signed values, and uses both stacking operators', () => {
    const context = seeleContext(
      stat('ATK', -40),
      stat('DMG_RED', 20),
      stat('FINAL_DMG_BOOST', 10),
      group('enabled', [stat('ATK', 100), stat('ATK', 999, { disabled: true }), stat('CR', -7), stat('DMG_RED', 30), stat('FINAL_DMG_BOOST', 20)]),
      group('disabled', [stat('ATK', 999), stat('CR', 50)], true),
    )
    const baseline = defaultAction(seeleContext(), AbilityKind.BASIC).precomputedStats
    for (const action of [defaultAction(context, AbilityKind.BASIC), context.rotationActions[0]]) {
      const x = action.precomputedStats
      expect(x.getValue(AKey.ATK, 0) - baseline.getValue(AKey.ATK, 0)).toBeCloseTo(60)
      expect(x.getValue(AKey.CR, 0) - baseline.getValue(AKey.CR, 0)).toBeCloseTo(-0.07)
      expect(x.getValue(AKey.DMG_RED, 0)).toBeCloseTo(1 - (1 - baseline.getValue(AKey.DMG_RED, 0)) * 0.8 * 0.7)
      expect(1 + x.getValue(AKey.FINAL_DMG_BOOST, 0)).toBeCloseTo((1 + baseline.getValue(AKey.FINAL_DMG_BOOST, 0)) * 1.1 * 1.2)
    }
  })

  test('unconvertible ATK increases Robin’s own damage without changing her team ATK buff', () => {
    const form = generateFullDefaultForm(Robin.id, Robin.defaultLightCone, 0, 1)
    function results(...bonuses: CombatStatBuff[]) {
      const context = generateContext({ ...form, combatBuffs: [stat('ATK', 2000), ...bonuses] })
      return {
        basic: evaluate(context, defaultAction(context, AbilityKind.BASIC), 0).damage,
        teamBuff: evaluate(context, defaultAction(context, AbilityKind.BUFF), 0).damage,
      }
    }

    const baseline = results()
    const regular = results(stat('ATK', 1000, { id: 'bonus' }))
    const unconvertible = results(stat('UNCONVERTIBLE_ATK_BUFF', 1000))
    expect(regular.basic).toBeGreaterThan(baseline.basic)
    expect(regular.teamBuff).toBeGreaterThan(baseline.teamBuff)
    expect(unconvertible.basic).toBeCloseTo(regular.basic)
    expect(unconvertible.teamBuff).toBeCloseTo(baseline.teamBuff)
  })

  test('multiplies unrestricted and filtered final damage only for matching hits', () => {
    const skill: CombatActionModifier = { ...crit, id: 'skill', critDamageType: [DamageTag.SKILL] }
    const attack = stat('ATK', 1000)
    const base = seeleContext(attack, skill)
    const boosted = seeleContext(attack, skill, stat('FINAL_DMG_BOOST', 10), stat('FINAL_DMG_BOOST', 20, { damageTags: [DamageTag.SKILL] }))
    const action = boosted.rotationActions[0]
    const basic = evaluate(boosted, action, 0)
    const extra = evaluate(boosted, action, 1)
    expect(basic.damage / evaluate(base, base.rotationActions[0], 0).damage).toBeCloseTo(1.10)
    expect(extra.damage / evaluate(base, base.rotationActions[0], 1).damage).toBeCloseTo(1.32)

    const actionIndex = action.precomputedStats.getActionIndex(0, AKey.FINAL_DMG_BOOST)
    const hitIndex = action.precomputedStats.getHitIndex(0, 1, HKey.FINAL_DMG_BOOST)
    expect(extra.shader).toContain(`(1.0 + (*p_container)[${actionIndex}]) * (1.0 + (*p_container)[${hitIndex}])`)
  })

  test('selecting every damage type keeps DMG Boost on the Break hit', () => {
    function breakDamage(damageTags: CombatDamageType[]) {
      const context = seeleContext(stat('BOOST', 50, { damageTags }))
      return evaluate(context, defaultAction(context, AbilityKind.BREAK), 0).damage
    }

    const boosted = breakDamage([]) * 1.5
    expect(breakDamage([DamageTag.BREAK])).toBeCloseTo(boosted)
    expect(breakDamage(DAMAGE_TAG_FLAGS)).toBeCloseTo(boosted)
  })

  test('selecting every named element excludes elementless heals', () => {
    const form = generateFullDefaultForm(Hyacine.id, Hyacine.defaultLightCone, 0, 1)

    function skillHeal(...combatBuffs: CombatBuffItem[]) {
      const context = generateContext({ ...form, combatBuffs })
      return evaluate(context, defaultAction(context, AbilityKind.SKILL_HEAL), 0).damage
    }

    const baseline = skillHeal()
    expect(skillHeal(stat('HP', 1000, { elementTags: [...combatElements] }))).toBeCloseTo(baseline)
    expect(skillHeal(stat('HP', 1000))).toBeGreaterThan(baseline)
  })

  test('Hyacine uses the same padded heal slot on CPU and GPU when extra Basic hits widen the container', () => {
    const form = generateFullDefaultForm(Hyacine.id, Hyacine.defaultLightCone, 0, 1)
    const context = generateContext({ ...form, combatBuffs: [crit, { ...crit, id: 'second' }] })
    const action = defaultAction(context, AbilityKind.MEMO_SKILL)
    expect(action.config.arrayLength).toBeLessThan(context.maxContainerArrayLength)

    const heal = action.hits![0]
    const statsLength = Math.max(...context.allActions.map((action) => action.config.registersOffset))
    const index = statsLength + context.allActions.length + heal.registerIndex

    const container = new ComputedStatsContainer()
    container.initializeArrays(context)
    container.setConfig(action.config)
    container.a[statsLength - 1] = 42
    container.setHitRegisterValue(heal.registerIndex, 123)
    expect(container.a[index]).toBe(123)
    container.clearRegisters()
    expect(container.a[index]).toBe(0)
    expect(container.a[statsLength - 1]).toBe(42)

    const shaders = action.hits!.map((hit, i) => getDamageFunction(hit.damageFunctionType).wgsl(action, i, context))
    expect(shaders[0]).toContain(`(*p_container)[${index}] = heal;`)
    expect(shaders[1]).toContain(`let healValue = (*p_container)[${index}];`)
  })

  test.each(
    [
      ['ATK', Lingsha, AbilityKind.SKILL_HEAL],
      ['HP', Hyacine, AbilityKind.SKILL_HEAL],
      ['DEF', March7th, AbilityKind.SKILL_SHIELD],
    ] as const,
  )('applies Skill-only %s scaling to matching heals and shields', (key, character, ability) => {
    const form = generateFullDefaultForm(character.id, character.defaultLightCone, 0, 1)
    function result(...combatBuffs: CombatBuffItem[]) {
      const context = generateContext({ ...form, combatBuffs })
      return evaluate(context, defaultAction(context, ability), 0).damage
    }

    const baseline = result()
    const boosted = result(stat(key, 1000))
    expect(boosted).toBeGreaterThan(baseline)
    expect(result(stat(key, 1000, { damageTags: [DamageTag.SKILL] }))).toBeCloseTo(boosted)
    expect(result(stat(key, 1000, { damageTags: [DamageTag.ULT] }))).toBeCloseTo(baseline)
    expect(result(stat(key, 1000, { damageTags: [DamageTag.SKILL], elementTags: [ElementTag.Fire] }))).toBeCloseTo(baseline)
  })

  test.each([{ elementTags: [] }, { elementTags: [ElementTag.Wind as const] }])(
    'healing bonuses respect Skill filters and ignore elements $elementTags',
    ({ elementTags }) => {
      const form = generateFullDefaultForm(Hyacine.id, Hyacine.defaultLightCone, 0, 1)
      const baseline = generateContext(form)
      const filtered = generateContext({ ...form, combatBuffs: [stat('OHB', 20, { damageTags: [DamageTag.SKILL], elementTags })] })
      const unrestricted = generateContext({ ...form, combatBuffs: [stat('OHB', 20, { elementTags })] })

      for (const ability of [AbilityKind.SKILL_HEAL, AbilityKind.ULT_HEAL]) {
        const action = defaultAction(baseline, ability)
        const initial = evaluate(baseline, action, 0).damage
        const ohb = action.precomputedStats.getValue(AKey.OHB, 0)
        const boosted = initial * (1 + ohb + 0.2) / (1 + ohb)

        expect(initial).toBeGreaterThan(0)
        expect(evaluate(unrestricted, defaultAction(unrestricted, ability), 0).damage).toBeCloseTo(boosted)
        expect(evaluate(filtered, defaultAction(filtered, ability), 0).damage).toBeCloseTo(ability === AbilityKind.SKILL_HEAL ? boosted : initial)
      }
    },
  )

  test.each([TrailblazerPreservationCaelus, TrailblazerPreservationStelle])('matches Fire bonuses on $id Basic, Ultimate and Break', (character) => {
    const form = generateFullDefaultForm(character.id, character.defaultLightCone, 0, 1)
    const attack = stat('ATK', 1000)
    form.combatBuffs = [attack]
    const baseline = generateContext(form)
    const bonus = (element: ElementTag.Fire | ElementTag.Physical) => stat('FINAL_DMG_BOOST', 20, { elementTags: [element] })
    const fire = generateContext({ ...form, combatBuffs: [attack, bonus(ElementTag.Fire)] })
    const physical = generateContext({ ...form, combatBuffs: [attack, bonus(ElementTag.Physical)] })

    for (const ability of [AbilityKind.BASIC, AbilityKind.ULT, AbilityKind.BREAK]) {
      const damage = (context: OptimizerContext) => evaluate(context, defaultAction(context, ability), 0).damage
      const initial = damage(baseline)
      expect(initial).toBeGreaterThan(0)
      expect(damage(fire)).toBeCloseTo(initial * 1.2)
      expect(damage(physical)).toBeCloseTo(initial)
    }
  })

  test('combines entity, damage, and element filters on existing and added hits', () => {
    const form = generateFullDefaultForm(Castorice.id, Castorice.defaultLightCone, 0, 1)
    form.characterConditionals = { ...form.characterConditionals, memospriteActive: true }
    const extraSkill: CombatActionModifier = { ...crit, abilities: [AbilityKind.SKILL], critDamageType: [DamageTag.SKILL] }
    const extraHits = [
      extraSkill,
      { ...extraSkill, id: 'wrong-element', element: ElementTag.Fire },
      { ...extraSkill, id: 'wrong-tag', critDamageType: [DamageTag.BASIC] },
      { ...extraSkill, id: 'alternate-tags', element: ElementTag.Ice, critDamageType: [DamageTag.ULT] },
    ] satisfies CombatBuff[]
    const baseline = defaultAction(generateContext({ ...form, combatBuffs: extraHits }), AbilityKind.SKILL)
    const context = generateContext({
      ...form,
      combatBuffs: [
        ...extraHits,
        stat('CR', 35, { targetTag: TargetTag.Memosprite, damageTags: [DamageTag.SKILL, DamageTag.ULT], elementTags: [ElementTag.Quantum, ElementTag.Ice] }),
      ],
    })
    const skill = defaultAction(context, AbilityKind.SKILL)
    expect(skill.hits).toHaveLength(6)
    const memo = skill.hits![1].sourceEntityIndex
    expect(memo).toBe(1)
    const difference = (hitIndex: number, entityIndex?: number) =>
      skill.precomputedStats.getValue(AKey.CR, hitIndex, entityIndex) - baseline.precomputedStats.getValue(AKey.CR, hitIndex, entityIndex)
    expect(difference(0)).toBe(0)
    expect(difference(1)).toBeCloseTo(0.35)
    expect(difference(2, memo)).toBeCloseTo(0.35)
    expect(difference(3, memo)).toBe(0)
    expect(difference(4, memo)).toBe(0)
    expect(difference(5, memo)).toBeCloseTo(0.35)
  })
})

describe('extra action modifiers', () => {
  test('adds all six formulas in list order to matching default and rotation actions', () => {
    const dot = { ...basicModifier, id: 'dot', kind: Kind.Dot, atkScaling: 100, dotBaseChance: 100 } as const
    const context = seeleContext(
      stat('ATK', 1000),
      crit,
      group('enabled', [
        { ...basicModifier, id: 'additional', kind: Kind.Additional, atkScaling: 100, critRate: 50, critDamage: 100 },
        dot,
        { ...basicModifier, id: 'break', kind: Kind.Break, element: ElementTag.Physical, breakScaling: 100 },
        { ...basicModifier, id: 'super-break', kind: Kind.SuperBreak, superBreakScaling: 100 },
        { ...dot, id: 'disabled-dot', abilities: [], disabled: true },
      ]),
      group('disabled', [dot], true),
      { ...basicModifier, id: 'elation', kind: Kind.Elation, elationScaling: 100, punchlineStacks: 30 },
    )
    const kinds = [Kind.Crit, Kind.Additional, Kind.Dot, Kind.Break, Kind.SuperBreak, Kind.Elation]
    for (const action of [defaultAction(context, AbilityKind.BASIC), context.rotationActions[0]]) {
      const hits = action.hits!
      expect(hits.slice(1).map((hit) => hit.damageFunctionType)).toEqual(kinds)
      expect(hits[2]).toMatchObject({ atkScaling: 1, crOverride: 0.5, cdOverride: 1 })
      expect(hits[3]).toMatchObject({ atkScaling: 1, dotBaseChance: 1 })
      expect(hits[4].damageElement).toBe(ElementTag.Physical)
      expect(hits[5].referenceHit).toBe(hits[0])
      expect(hits[5]).toMatchObject({ superBreakScalingOverride: 1 })
      for (const hit of hits.slice(1)) {
        const { damage, shader } = evaluate(context, action, hit.localHitIndex)
        expect(damage, Kind[hit.damageFunctionType]).toBeGreaterThan(0)
        if (hit.damageFunctionType === Kind.SuperBreak) expect(shader).toContain('let superBreakModMulti = 1.0;')
      }
    }
    expect(defaultAction(context, AbilityKind.BREAK).hits!.map((hit) => hit.damageFunctionType)).toEqual([Kind.Break])
  })

  test('uses the chosen CRIT scaling stat and treats an empty ability filter as all actions', () => {
    const context = seeleContext(
      stat('ATK', 600),
      stat('HP', 1600),
      stat('DEF', 1200),
      crit,
      { ...crit, id: 'hp', abilities: [], critScalingStat: Stats.HP, critScalingValue: 75 },
      { ...crit, id: 'def', critScalingStat: Stats.DEF, critScalingValue: 25 },
    )
    const basic = defaultAction(context, AbilityKind.BASIC)
    const baseDamage = evaluate(context, basic, 0).damage
    const x = basic.precomputedStats
    const atk = x.getValue(AKey.ATK, 0)
    const atkScaled = evaluate(context, basic, 1)
    const hpScaled = evaluate(context, basic, 2)
    const defScaled = evaluate(context, basic, 3)
    expect(atkScaled.damage / baseDamage).toBeCloseTo(1.5)
    expect(hpScaled.damage / baseDamage).toBeCloseTo(0.75 * x.getValue(AKey.HP, 0) / atk)
    expect(defScaled.damage / baseDamage).toBeCloseTo(0.25 * x.getValue(AKey.DEF, 0) / atk)
    expect(atkScaled.shader).toContain('let abilityMulti = 1.5 * atk')
    expect(hpScaled.shader).toContain('+ 0.75 * hp')
    expect(defScaled.shader).toContain('+ 0.25 * def')
    expect(defaultAction(context, AbilityKind.BREAK).hits!.map((hit) => hit.damageFunctionType)).toEqual([Kind.Break, Kind.Crit])
  })

  test('uses Additional rate and damage overrides independently of the character stats', () => {
    const additional = { ...basicModifier, id: 'zero-rate', kind: Kind.Additional, atkScaling: 100, critRate: 0, critDamage: 100 } as const
    const context = seeleContext(
      stat('ATK', 1000),
      stat('CR', 25),
      stat('CD', 80),
      additional,
      { ...additional, id: 'half-rate', critRate: 50 },
      { ...additional, id: 'higher-damage', critRate: 50, critDamage: 160 },
      { ...additional, id: 'zero-damage', critRate: 50, critDamage: 0 },
    )
    const basic = defaultAction(context, AbilityKind.BASIC)
    const noCrit = evaluate(context, basic, 1)
    const halfRate = evaluate(context, basic, 2)
    const higherDamage = evaluate(context, basic, 3)
    const zeroDamage = evaluate(context, basic, 4)
    expect(noCrit.damage).toBeGreaterThan(0)
    expect(halfRate.damage / noCrit.damage).toBeCloseTo(1.5)
    expect(higherDamage.damage / noCrit.damage).toBeCloseTo(1.8)
    expect(zeroDamage.damage).toBeCloseTo(noCrit.damage)
    expect(noCrit.shader).toMatch(/let cr: f32 = 0(?:\.0)?;/)
    expect(halfRate.shader).toContain('let cr: f32 = 0.5;')
    expect(higherDamage.shader).toContain('let cd: f32 = 1.6;')
    expect(zeroDamage.shader).toMatch(/let cd: f32 = 0(?:\.0)?;/)
  })

  test('scales DOT by application chance and Elation by punchline stacks', () => {
    const dot = { ...basicModifier, id: 'dot-low', kind: Kind.Dot, atkScaling: 100, dotBaseChance: 25 } as const
    const elation = { ...basicModifier, id: 'elation-zero', kind: Kind.Elation, elationScaling: 50, punchlineStacks: 0 } as const
    const context = seeleContext(stat('ATK', 1000), dot, { ...dot, id: 'dot-high', dotBaseChance: 50 }, elation, {
      ...elation,
      id: 'elation-60',
      punchlineStacks: 60,
    })
    const basic = defaultAction(context, AbilityKind.BASIC)
    const dotLow = evaluate(context, basic, 1)
    const dotHigh = evaluate(context, basic, 2)
    const elationZero = evaluate(context, basic, 3)
    const elationSixty = evaluate(context, basic, 4)
    expect(dotHigh.damage / dotLow.damage).toBeCloseTo(2)
    expect(dotHigh.shader).toContain('effectiveDotChance = min(1.0, 0.5 *')
    expect(elationSixty.damage / elationZero.damage).toBeCloseTo(2)
    expect(elationSixty.shader).toContain('punchlineMulti = 1.0 + (5.0 * 60.0) / (60.0 + 240.0)')
    expect(elationSixty.shader).toMatch(/7535\.107\s*\* 0\.5/)
  })

  test('scales ordinary and added Break hits by their own elements', () => {
    const noElement = { ...basicModifier, id: 'elementless', kind: Kind.Break, breakScaling: 75 } as const
    const context = seeleContext(noElement, { ...noElement, id: 'physical', element: ElementTag.Physical })
    const basic = defaultAction(context, AbilityKind.BASIC)
    const elementless = evaluate(context, basic, 1)
    const physical = evaluate(context, basic, 2)
    const ordinary = evaluate(context, defaultAction(context, AbilityKind.BREAK), 0)
    const ordinaryBase = 3767.5533 * 1.5 * 0.9 * 0.5
    expect(elementless.damage).toBeCloseTo(ordinaryBase * 0.75)
    expect(physical.damage).toBeCloseTo(ordinaryBase * 2 * 0.75)
    expect(ordinary.damage).toBeCloseTo(ordinaryBase * 0.5)
    expect(elementless.shader).toContain('let breakBaseMulti = 3767.5533 * 1.0')
    expect(physical.shader).toContain('let breakBaseMulti = 3767.5533 * 2.0')
    expect(ordinary.shader).toContain('let breakBaseMulti = 3767.5533 * 0.5')
    expect(physical.shader).toContain('* 0.75;')
  })

  test('adds a Super Break for each toughness source and none for a zero-source action', () => {
    const form = generateFullDefaultForm(Sparxie.id, Sparxie.defaultLightCone, 0, 1)
    form.combatBuffs = [{ ...basicModifier, id: 'all-super-break', abilities: [], kind: Kind.SuperBreak, superBreakScaling: 80 }]
    const context = generateContext(form)
    const basic = defaultAction(context, AbilityKind.BASIC)
    const [critSource, elationSource, first, second] = basic.hits!
    expect(basic.hits).toHaveLength(4)
    expect(critSource.toughnessDmg).toBe(10)
    expect(elationSource.toughnessDmg).toBe(5)
    expect(first.referenceHit).toBe(critSource)
    expect(second.referenceHit).toBe(elationSource)
    expect(second.sourceEntityIndex).toBe(elationSource.sourceEntityIndex)
    const firstResult = evaluate(context, basic, first.localHitIndex)
    const secondResult = evaluate(context, basic, second.localHitIndex)
    expect(firstResult.damage / secondResult.damage).toBeCloseTo(2)
    expect(secondResult.shader).toContain('effectiveToughness = breakEfficiencyMulti * 5.0 + 0.0;')
    expect(defaultAction(context, AbilityKind.BREAK).hits!.map((hit) => hit.damageFunctionType)).toEqual([Kind.Break])
  })

  test('keeps fixed toughness outside efficiency and overrides a nonzero teammate Super Break multiplier', () => {
    const form = generateFullDefaultForm(FireflyB1.id, FireflyB1.defaultLightCone, 0, 1)
    form.teammate0 = generateFullDefaultForm(TheDahlia.id, TheDahlia.defaultLightCone, 1, 1, true)
    const modifier = {
      ...basicModifier,
      id: 'fixed-super-break',
      abilities: [AbilityKind.SKILL],
      kind: Kind.SuperBreak,
      superBreakScaling: 80,
    } satisfies CombatBuff
    const controlContext = generateContext({ ...form, combatBuffs: [modifier] })
    const control = defaultAction(controlContext, AbilityKind.SKILL)
    const context = generateContext({
      ...form,
      combatBuffs: [modifier, stat('BREAK_EFFICIENCY_BOOST', 50, { damageTags: [DamageTag.SKILL] })],
    })
    const skill = defaultAction(context, AbilityKind.SKILL)
    const [source, ordinary, extra] = skill.hits!
    expect(skill.hits).toHaveLength(3)
    expect(source).toMatchObject({ toughnessDmg: 30, fixedToughnessDmg: 30 })
    expect(ordinary.referenceHit).toBe(source)
    expect(extra.referenceHit).toBe(source)

    const x = skill.precomputedStats
    const teamModifier = x.getValue(AKey.SUPER_BREAK_MODIFIER, ordinary.localHitIndex)
    const originalEfficiency = control.precomputedStats.getValue(AKey.BREAK_EFFICIENCY_BOOST, 0)
    expect(teamModifier).toBeGreaterThan(0)
    expect(x.getValue(AKey.BREAK_EFFICIENCY_BOOST, 0)).toBeCloseTo(originalEfficiency + 0.5)
    expect(x.getValue(AKey.BREAK_EFFICIENCY_BOOST, extra.localHitIndex)).toBeCloseTo(originalEfficiency)

    const ordinaryResult = evaluate(context, skill, ordinary.localHitIndex)
    const extraResult = evaluate(context, skill, extra.localHitIndex)
    const controlResult = evaluate(controlContext, control, extra.localHitIndex)
    expect(ordinaryResult.damage).toBeGreaterThan(0)
    expect(extraResult.damage / ordinaryResult.damage).toBeCloseTo(0.8 / teamModifier)
    expect(extraResult.damage / controlResult.damage).toBeCloseTo((30 * (1.5 + originalEfficiency) + 30) / (30 * (1 + originalEfficiency) + 30))
    expect(extraResult.shader).toContain('let superBreakModMulti = 0.8;')
    expect(extraResult.shader).toContain('let effectiveToughness = breakEfficiencyMulti * 30.0 + 30.0;')
    expect(extraResult.shader).toContain(`let breakEfficiencyMulti = 1.0 + ${containerGetValue(0, 0, AKey.BREAK_EFFICIENCY_BOOST, skill.config)};`)
    expect(ordinaryResult.shader).toContain(
      `let superBreakModMulti = ${containerGetValue(0, ordinary.localHitIndex, AKey.SUPER_BREAK_MODIFIER, skill.config)} + 0.0;`,
    )
  })
})
