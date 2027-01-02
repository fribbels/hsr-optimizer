import { AKeyNames } from 'lib/optimization/engine/config/keys'
import {
  DamageTag,
  ElementTag,
  TargetTag,
} from 'lib/optimization/engine/config/tag'
import { DamageFunctionType } from 'lib/optimization/engine/damage/damageCalculator'
import { parseCombatStatKey } from 'lib/optimization/rotation/combatStatKey'
import { AbilityKind } from 'lib/optimization/rotation/turnAbilityConfig'
import { normalizeCombatBuffs } from 'lib/services/migrations/combatBuffs'
import { CombatBuffType } from 'types/form'
import {
  describe,
  expect,
  it,
} from 'vitest'

const legacyStat = {
  id: 'flat-attack',
  type: 0,
  disabled: true,
  targetTag: 16,
  damageTags: [1],
  elementTags: [2],
  statKey: 5,
  value: 300,
}

const namedStat = {
  ...legacyStat,
  id: 'critical-rate',
  statKey: 'CR',
  value: 29,
}

const legacyHit = {
  id: 'break',
  type: 1,
  disabled: false,
  kind: 3,
  abilities: ['BASIC'],
  element: 0,
  breakScaling: 100,
}

const legacyGroup = {
  id: 'group',
  type: 2,
  disabled: true,
  name: 'Effects',
  buffs: [legacyStat, legacyHit],
}

describe('normalizeCombatBuffs', () => {
  it('preserves named stats and converts numeric keys once, including inside groups', () => {
    const buffs = normalizeCombatBuffs([namedStat, legacyGroup])
    expect(buffs).toEqual([namedStat, { ...legacyGroup, buffs: [{ ...legacyStat, statKey: 'ATK' }, legacyHit] }])
    expect(normalizeCombatBuffs(buffs)).toEqual(buffs)
  })

  it('normalizes mixed forms and salvages valid effects in damaged arrays', () => {
    const damaged = { ...legacyStat, id: 'damaged', statKey: undefined, value: null }
    const inputs = [
      undefined,
      null,
      { ATK: 300, CR: 0.07 },
      [
        damaged,
        { ...legacyStat, statKey: 44, damageTags: [], elementTags: [] },
        { ...legacyGroup, buffs: [legacyStat, damaged, legacyGroup, legacyHit] },
        { ...legacyHit, kind: 999 },
        { ...legacyStat, damageTags: null },
        namedStat,
      ],
    ]

    expect(inputs.map(normalizeCombatBuffs)).toEqual([
      [],
      [],
      [expect.objectContaining({ statKey: 'ATK', value: 300 }), expect.objectContaining({ statKey: 'CR', value: 7 })],
      [{ ...legacyGroup, buffs: [{ ...legacyStat, statKey: 'ATK' }, legacyHit] }, namedStat],
    ])
  })

  it('drops unsafe amounts and hit parameters while retaining valid group members', () => {
    const reduction = { ...namedStat, statKey: 'DMG_RED', value: 30, damageTags: [], elementTags: [] }
    const elation = {
      id: 'elation',
      type: CombatBuffType.ActionModifier,
      disabled: false,
      abilities: [],
      element: ElementTag.None,
      kind: DamageFunctionType.Elation,
      elationScaling: 30,
      punchlineStacks: 0,
    }
    const buffs = [
      { ...elation, punchlineStacks: -240 },
      { ...elation, punchlineStacks: 1.5 },
      { ...legacyHit, kind: DamageFunctionType.Additional, atkScaling: 100, critRate: 101, critDamage: 100 },
      { ...legacyHit, kind: DamageFunctionType.Dot, atkScaling: 100, dotBaseChance: -10 },
      { ...legacyHit, breakScaling: -1 },
      elation,
    ]
    const result = normalizeCombatBuffs([{ ...reduction, value: 100 }, { ...legacyGroup, buffs }, reduction])
    expect(result).toEqual([{ ...legacyGroup, buffs: [elation] }, reduction])
  })

  it('converts the 18 beta stats and preserves generated IDs on another load', () => {
    const dict = {
      ATK: 300,
      HP: 500,
      DEF: 200,
      SPD: -2.5,
      ATK_P: 0.29,
      HP_P: 0.29,
      DEF_P: 0.29,
      SPD_P: 0.29,
      CR: 0.07,
      CD: -0.29,
      EHR: 0.29,
      BE: 0.29,
      BOOST: 0.29,
      DEF_PEN: 0.29,
      RES_PEN: 0.29,
      EFFECT_RES_PEN: 0.29,
      VULNERABILITY: 0.29,
      BREAK_EFFICIENCY: 0.25,
    }
    const expected = [
      ['ATK', 300],
      ['HP', 500],
      ['DEF', 200],
      ['SPD', -2.5],
      ['ATK_P', 29],
      ['HP_P', 29],
      ['DEF_P', 29],
      ['SPD_P', 29],
      ['CR', 7],
      ['CD', -29],
      ['EHR', 29],
      ['BE', 29],
      ['BOOST', 29],
      ['DEF_PEN', 29],
      ['RES_PEN', 29],
      ['EFFECT_RES_PEN', 29],
      ['VULNERABILITY', 29],
      ['BREAK_EFFICIENCY_BOOST', 25],
    ].map(([statKey, value]) => ({
      statKey,
      value,
      type: CombatBuffType.StatBuff,
      id: expect.any(String),
      targetTag: TargetTag.FullTeam,
      damageTags: [],
      elementTags: [],
      disabled: false,
    }))
    const buffs = normalizeCombatBuffs(dict)
    expect(buffs).toEqual(expected)
    expect(new Set(buffs.map((buff) => buff.id)).size).toBe(18)
    expect(normalizeCombatBuffs(buffs)).toEqual(buffs)
  })

  it('skips empty, invalid and unknown beta stats', () => {
    const input = {
      HP: 0,
      HP_P: 1e-8,
      ATK_P: Number.MAX_VALUE,
      DEF: '300',
      CR: Infinity,
      CD: NaN,
      SPD: null,
      BOOST: true,
      unexpected: 2,
      constructor: 3,
    }
    expect(normalizeCombatBuffs(input)).toEqual([])
  })
})

describe('persisted identifiers', () => {
  it('accepts every current buffable stat by name independently of the historical IDs', () => {
    for (const key of AKeyNames) {
      if (key !== 'EHP') expect(parseCombatStatKey(key)).toBe(key)
    }
  })

  // Keep the original names literal so engine renames cannot change the expected save format.
  it.each([
    [0, 'HP_P'],
    [1, 'ATK_P'],
    [2, 'DEF_P'],
    [3, 'SPD_P'],
    [4, 'HP'],
    [5, 'ATK'],
    [6, 'DEF'],
    [7, 'SPD'],
    [8, 'CR'],
    [9, 'CD'],
    [10, 'EHR'],
    [11, 'RES'],
    [12, 'BE'],
    [13, 'ERR'],
    [14, 'OHB'],
    [15, 'BOOST'],
    [16, 'VULNERABILITY'],
    [17, 'RES_PEN'],
    [18, 'DEF_PEN'],
    [19, 'BREAK_EFFICIENCY_BOOST'],
    [20, 'FINAL_DMG_BOOST'],
    [21, 'TRUE_DMG_MODIFIER'],
    [22, 'PHYSICAL_DMG_BOOST'],
    [23, 'FIRE_DMG_BOOST'],
    [24, 'ICE_DMG_BOOST'],
    [25, 'LIGHTNING_DMG_BOOST'],
    [26, 'WIND_DMG_BOOST'],
    [27, 'QUANTUM_DMG_BOOST'],
    [28, 'IMAGINARY_DMG_BOOST'],
    [29, 'ELATION'],
    [30, 'MERRYMAKING'],
    [31, 'UNCONVERTIBLE_HP_BUFF'],
    [32, 'UNCONVERTIBLE_ATK_BUFF'],
    [33, 'UNCONVERTIBLE_DEF_BUFF'],
    [34, 'UNCONVERTIBLE_SPD_BUFF'],
    [35, 'UNCONVERTIBLE_CR_BUFF'],
    [36, 'UNCONVERTIBLE_CD_BUFF'],
    [37, 'UNCONVERTIBLE_EHR_BUFF'],
    [38, 'UNCONVERTIBLE_BE_BUFF'],
    [39, 'UNCONVERTIBLE_OHB_BUFF'],
    [40, 'UNCONVERTIBLE_RES_BUFF'],
    [41, 'UNCONVERTIBLE_ERR_BUFF'],
    [42, 'UNCONVERTIBLE_ELATION_BUFF'],
    [43, 'DMG_RED'],
    [45, 'EFFECT_RES_PEN'],
    [46, 'CR_BOOST'],
    [47, 'CD_BOOST'],
    [48, 'SUPER_BREAK_MODIFIER'],
  ])('decodes historical stat %s as %s', (value, expected) => {
    expect(parseCombatStatKey(value)).toBe(expected)
  })

  it.each([-1, 1.5, 44, 'EHP', 49, '0', NaN, Infinity, 'toString', '__proto__', null, undefined])('rejects an invalid stat key %s', (value) => {
    expect(parseCombatStatKey(value)).toBeUndefined()
  })

  it('keeps saved variant discriminators and tags compatible', () => {
    expect([CombatBuffType.StatBuff, CombatBuffType.ActionModifier, CombatBuffType.Group]).toEqual([0, 1, 2])
    expect([
      DamageFunctionType.Crit,
      DamageFunctionType.Dot,
      DamageFunctionType.Break,
      DamageFunctionType.SuperBreak,
      DamageFunctionType.Additional,
      DamageFunctionType.Elation,
    ]).toEqual([1, 2, 3, 4, 5, 9])
    expect([DamageTag.BASIC, DamageTag.ADDITIONAL, DamageTag.ASSIST]).toEqual([1, 256, 1024])
    expect([ElementTag.None, ElementTag.Fire, ElementTag.Imaginary]).toEqual([0, 2, 64])
    expect([TargetTag.FullTeam, TargetTag.SingleTarget, TargetTag.SelfAndMemosprite]).toEqual([16, 32, 7])
    expect([AbilityKind.BASIC, AbilityKind.ELATION_SKILL]).toEqual(['BASIC', 'ELATION_SKILL'])
  })
})
