import sampleSave from 'data/sample-save.json' with { type: 'json' }
import {
  DamageTag,
  ElementTag,
  TargetTag,
} from 'lib/optimization/engine/config/tag'
import { DamageFunctionType } from 'lib/optimization/engine/damage/damageCalculator'
import { parseCombatStatKey } from 'lib/optimization/rotation/combatStatKey'
import { AbilityKind } from 'lib/optimization/rotation/turnAbilityConfig'
import { migrateCombatBuffs } from 'lib/services/migrations/combatBuffs'
import type { CharacterId } from 'types/character'
import {
  CombatBuffType,
  type Form,
} from 'types/form'
import type { HsrOptimizerSaveFormat } from 'types/store'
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

function saveWithForms(forms: Array<{ combatBuffs?: unknown }>, completedMigrations?: Record<string, number>): HsrOptimizerSaveFormat {
  return {
    characters: forms.map((form, index) => {
      const characterId = sampleSave.characters[index].id as CharacterId
      return { id: characterId, equipped: {}, form: { characterId, ...form } as Form }
    }),
    relics: [],
    completedMigrations,
  }
}

describe('migrateCombatBuffs', () => {
  it('initializes all eight forms in the bundled sample and records completion', () => {
    const save = JSON.parse(JSON.stringify(sampleSave)) as HsrOptimizerSaveFormat
    migrateCombatBuffs(save)
    expect(save.characters.map((character) => character.form.combatBuffs)).toEqual(Array.from({ length: 8 }, () => []))
    expect(save.completedMigrations).toMatchObject({ COMBAT_BUFFS: 1 })
  })

  it.each<HsrOptimizerSaveFormat['completedMigrations']>([undefined, {}, { COMBAT_BUFFS: 1, OTHER: 3 }])(
    'normalizes arrays independently of the marker (%j)',
    (marker) => {
      const save = saveWithForms([{ combatBuffs: [namedStat, legacyGroup] }], marker)
      migrateCombatBuffs(save)
      const buffs = save.characters[0].form.combatBuffs
      expect(buffs).toEqual([namedStat, { ...legacyGroup, buffs: [{ ...legacyStat, statKey: 'ATK' }, legacyHit] }])

      migrateCombatBuffs(save)
      expect(save.characters[0].form.combatBuffs).toEqual(buffs)
      expect(save.completedMigrations).toEqual({ ...marker, COMBAT_BUFFS: 1 })
    },
  )

  it('normalizes mixed forms and salvages valid effects in damaged arrays', () => {
    const damaged = { ...legacyStat, id: 'damaged', statKey: undefined, value: null }
    const save = saveWithForms([
      {},
      { combatBuffs: null },
      { combatBuffs: { ATK: 300, CR: 0.07 } },
      {
        combatBuffs: [
          damaged,
          { ...legacyStat, statKey: 44, damageTags: [], elementTags: [] },
          { ...legacyGroup, buffs: [legacyStat, damaged, legacyGroup, legacyHit] },
          { ...legacyHit, kind: 999 },
          { ...legacyStat, damageTags: null },
          namedStat,
        ],
      },
    ], { COMBAT_BUFFS: 1 })

    migrateCombatBuffs(save)
    expect(save.characters.map((character) => character.form.combatBuffs)).toEqual([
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
    const save = saveWithForms([{ combatBuffs: [{ ...reduction, value: 100 }, { ...legacyGroup, buffs }, reduction] }])
    migrateCombatBuffs(save)
    expect(save.characters[0].form.combatBuffs).toEqual([{ ...legacyGroup, buffs: [elation] }, reduction])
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
    const save = saveWithForms([
      { combatBuffs: dict },
      { combatBuffs: { HP: 0, HP_P: 1e-8, DEF: '300', CR: Infinity, CD: NaN, SPD: null, BOOST: true, unexpected: 2, constructor: 3 } },
    ])
    migrateCombatBuffs(save)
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
    const buffs = save.characters[0].form.combatBuffs
    expect(buffs).toEqual(expected)
    expect(new Set(buffs.map((buff) => buff.id)).size).toBe(18)
    expect(save.characters[1].form.combatBuffs).toEqual([])
    migrateCombatBuffs(save)
    expect(save.characters[0].form.combatBuffs).toEqual(buffs)
  })
})

describe('persisted identifiers', () => {
  it.each([
    [0, 'HP_P'],
    [5, 'ATK'],
    [8, 'CR'],
    [19, 'BREAK_EFFICIENCY_BOOST'],
    [29, 'ELATION'],
    [43, 'DMG_RED'],
    [48, 'SUPER_BREAK_MODIFIER'],
    ['ATK', 'ATK'],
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
