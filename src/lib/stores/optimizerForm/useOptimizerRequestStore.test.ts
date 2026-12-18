// @vitest-environment jsdom
import { Kafka } from 'lib/conditionals/character/1000/Kafka'
import { Jingliu } from 'lib/conditionals/character/1200/Jingliu'
import { JingYuan } from 'lib/conditionals/character/1200/JingYuan'
import {
  ConditionalDataType,
  Sets,
} from 'lib/constants/constants'
import { TargetTag } from 'lib/optimization/engine/config/tag'
import {
  getCharacterById,
  useCharacterStore,
} from 'lib/stores/character/characterStore'
import { displayToInternal } from 'lib/stores/optimizerForm/optimizerFormConversions'
import {
  createDefaultFormState,
  createDefaultTeammate,
} from 'lib/stores/optimizerForm/optimizerFormDefaults'
import { type SetFilters } from 'lib/stores/optimizerForm/setFilterTypes'
import { useOptimizerRequestStore } from 'lib/stores/optimizerForm/useOptimizerRequestStore'
import { ExEidolon } from 'types/character'
import {
  CombatBuffType,
  type CombatStatBuff,
} from 'types/form'
import { type LightConeId } from 'types/lightCone'
import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

// ---- Constants ----

const LC_ALONG_THE_PASSING_SHORE = '23020' as LightConeId

// ---- Helpers ----

function state() {
  return useOptimizerRequestStore.getState()
}

// ---- Reset ----

beforeEach(() => {
  useCharacterStore.setState(useCharacterStore.getInitialState())
  useOptimizerRequestStore.setState(useOptimizerRequestStore.getInitialState())
})

// ---- Tests ----

describe('useOptimizerRequestStore', () => {
  it('EX preserves manual conditionals and clamps Jing Yuan hit defaults and serialized values on disable', () => {
    state().setCharacterId(JingYuan.id)
    state().setCharacterConditionals({ talentHitsPerAction: 10, talentAttacks: 7, skillCritBuff: false })
    state().setEx(ExEidolon.EX1)
    expect(state().characterConditionals).toEqual({ talentHitsPerAction: 10, talentAttacks: 7, skillCritBuff: false })
    state().setCharacterConditionals({ talentHitsPerAction: 30, talentAttacks: 25, skillCritBuff: false })
    const combo = {
      comboCharacter: {
        characterConditionals: {
          talentAttacks: { type: ConditionalDataType.NUMBER, partitions: [{ value: 25 }, { value: 5 }] },
        },
      },
    }
    state().setComboStateJson(JSON.stringify(combo))
    state().setEx(0)
    expect(state().characterConditionals).toEqual({ talentHitsPerAction: 10, talentAttacks: 10, skillCritBuff: false })
    combo.comboCharacter.characterConditionals.talentAttacks.partitions[0].value = 10
    expect(state().comboStateJson).toBe(JSON.stringify(combo))
    expect(displayToInternal(state()).characterConditionals).toEqual(state().characterConditionals)
  })

  it('form loading owns EX selection and teammate toggles preserve other controls', () => {
    state().setCharacterId(JingYuan.id)
    state().setEx(ExEidolon.EX1)
    state().setCharacterId(Kafka.id)
    expect(state().characterEx).toBe(ExEidolon.EX1)
    state().loadForm(displayToInternal({ ...state(), characterEx: 0 }))
    expect(state().characterEx).toBe(0)
    state().setEx(ExEidolon.EX1)
    expect(state().characterEx).toBe(0)
    state().setTeammate(0, {
      characterId: JingYuan.id,
      characterEx: ExEidolon.EX1,
      characterConditionals: { talentHitsPerAction: 25, talentAttacks: 18, skillCritBuff: false },
    })
    state().setTeammateField(0, 'characterEx', 0)
    expect(state().teammates[0].characterConditionals).toEqual({ talentHitsPerAction: 10, talentAttacks: 10, skillCritBuff: false })
  })

  it('loading saved EX-off values clamps conventional controls and serialized defaults while retaining custom turn values', () => {
    state().setCharacterId(JingYuan.id)
    state().setCharacterConditionals({ talentHitsPerAction: 30, talentAttacks: 27, skillCritBuff: false })
    state().setTeammate(0, {
      characterId: JingYuan.id,
      characterEx: ExEidolon.EX1,
      characterConditionals: { talentHitsPerAction: 25, talentAttacks: 21 },
    })
    const form = displayToInternal(state())
    if (form.teammate0) form.teammate0.characterEx = 0
    const combo = {
      comboCharacter: { characterConditionals: { talentAttacks: { type: ConditionalDataType.NUMBER, partitions: [{ value: 27 }, { value: 23 }] } } },
      comboTeammate0: { characterConditionals: { talentAttacks: { type: ConditionalDataType.NUMBER, partitions: [{ value: 21 }, { value: 17 }] } } },
    }
    form.comboStateJson = JSON.stringify(combo)
    state().loadForm(form)
    expect(state().characterConditionals.talentAttacks).toBe(10)
    expect(state().characterConditionals.skillCritBuff).toBe(false)
    expect(state().teammates[0].characterConditionals.talentAttacks).toBe(10)
    combo.comboCharacter.characterConditionals.talentAttacks.partitions[0].value = 10
    combo.comboTeammate0.characterConditionals.talentAttacks.partitions[0].value = 10
    expect(state().comboStateJson).toBe(JSON.stringify(combo))
  })
  describe('initial state', () => {
    it('store initializes with undefined characterId, three default teammates, and correct filter defaults', () => {
      expect(state().characterId).toBeUndefined()
      expect(state().teammates).toHaveLength(3)
      for (const teammate of state().teammates) {
        expect(teammate.characterId).toBeUndefined()
        expect(teammate.characterEidolon).toBe(0)
        expect(teammate.lightConeSuperimposition).toBe(1)
      }
      expect(state().enhance).toBe(9)
      expect(state().grade).toBe(5)
      expect(state().includeEquippedRelics).toBe(true)
      expect(state().combatBuffs).toEqual([])
    })
  })

  describe('simple setters update their respective fields', () => {
    it('filter setters update stat and rating fields', () => {
      state().setStatFilter('minAtk', 500)
      expect(state().statFilters.minAtk).toBe(500)

      state().setStatFilter('minAtk', undefined)
      expect(state().statFilters.minAtk).toBeUndefined()

      state().setRatingFilter('minBasic', 10000)
      expect(state().ratingFilters.minBasic).toBe(10000)
    })

    it('commits buffs to the focused character before a run and restores them after switching characters', () => {
      const kafkaForm = displayToInternal({ ...createDefaultFormState(), characterId: Kafka.id })
      const jingliuForm = displayToInternal({ ...createDefaultFormState(), characterId: Jingliu.id })
      const jingliu = { id: Jingliu.id, form: jingliuForm, equipped: {} }
      useCharacterStore.getState().setCharacters([{ id: Kafka.id, form: kafkaForm, equipped: {} }, jingliu])
      state().loadForm(kafkaForm)
      const buff: CombatStatBuff = {
        id: 'attack',
        type: CombatBuffType.StatBuff,
        statKey: 'ATK',
        value: 300,
        disabled: false,
        targetTag: TargetTag.FullTeam,
        damageTags: [],
        elementTags: [],
      }
      const buffs = [buff]

      state().setCombatBuffs(buffs)
      const savedKafka = getCharacterById(Kafka.id)
      if (!savedKafka) throw new Error('Missing saved character')
      expect(savedKafka.form.combatBuffs).toBe(buffs)
      expect(getCharacterById(Jingliu.id)).toBe(jingliu)

      state().setCombatBuffs(buffs)
      expect(getCharacterById(Kafka.id)).toBe(savedKafka)
      const replacement = [...buffs]
      state().setCombatBuffs(replacement)
      expect(state().combatBuffs).toBe(replacement)
      expect(getCharacterById(Kafka.id)?.form.combatBuffs).toBe(replacement)

      const edited = [{ ...buff, value: 341 }]
      state().setCombatBuffs(edited)
      state().loadForm(jingliuForm)
      expect(state().characterId).toBe(Jingliu.id)
      expect(state().combatBuffs).toEqual([])
      const latestKafka = getCharacterById(Kafka.id)
      if (!latestKafka) throw new Error('Missing saved character')
      expect(latestKafka.form.combatBuffs).toBe(edited)

      state().loadForm(latestKafka.form)
      expect(state().characterId).toBe(Kafka.id)
      expect(state().combatBuffs).toEqual(edited)
    })

    it('display and config setters update their fields', () => {
      state().setStatDisplay('base')
      state().setMemoDisplay('memo')
      state().setComboStateJson('{"test":1}')
      state().setComboType('ADVANCED' as any)
      state().setComboTurnAbilities(['BASIC' as any, 'SKILL' as any])
      state().setComboPreprocessor(false)
      state().setDeprioritizeBuffs(true)
      state().setResultSort('BASIC')
      state().setResultsLimit(2048)
      state().setStatSim({ key: 'test', benchmarks: {}, substatRolls: {} } as any)
      state().setEnemyField('enemyLevel', 80)

      expect(state().statDisplay).toBe('base')
      expect(state().memoDisplay).toBe('memo')
      expect(state().comboStateJson).toBe('{"test":1}')
      expect(state().comboType).toBe('ADVANCED')
      expect(state().comboTurnAbilities).toEqual(['BASIC', 'SKILL'])
      expect(state().comboPreprocessor).toBe(false)
      expect(state().deprioritizeBuffs).toBe(true)
      expect(state().resultSort).toBe('BASIC')
      expect(state().resultsLimit).toBe(2048)
      expect(state().statSim).toBeDefined()
      expect(state().enemyLevel).toBe(80)
    })
  })

  describe('teammate management', () => {
    it('setTeammateField updates one teammate without affecting others', () => {
      state().setTeammateField(0, 'characterId', Kafka.id)
      expect(state().teammates[0].characterId).toBe(Kafka.id)
      expect(state().teammates[1].characterId).toBeUndefined()
      expect(state().teammates[2].characterId).toBeUndefined()
    })

    it('clearTeammate resets targeted teammate to defaults', () => {
      state().setTeammateField(1, 'characterId', Jingliu.id)
      state().setTeammateField(1, 'characterEidolon', 4)
      state().clearTeammate(1)
      expect(state().teammates[1]).toEqual(createDefaultTeammate())
    })

    it('clearTeammateLightCone clears light cone but preserves character', () => {
      state().setTeammateField(0, 'characterId', Kafka.id)
      state().setTeammateField(0, 'lightCone', LC_ALONG_THE_PASSING_SHORE)
      state().setTeammateField(0, 'lightConeSuperimposition', 5)
      state().setTeammateField(0, 'lightConeConditionals', { x: 1 })
      state().clearTeammateLightCone(0)

      const teammate = state().teammates[0]
      expect(teammate.characterId).toBe(Kafka.id)
      expect(teammate.lightCone).toBeUndefined()
      expect(teammate.lightConeSuperimposition).toBe(1)
      expect(teammate.lightConeConditionals).toEqual({})
    })

    it('setTeammate batch updates multiple fields in a single state update', () => {
      state().setTeammate(0, {
        characterId: Kafka.id,
        characterEidolon: 6,
        lightCone: LC_ALONG_THE_PASSING_SHORE,
        lightConeSuperimposition: 5,
      })
      const teammate = state().teammates[0]
      expect(teammate.characterId).toBe(Kafka.id)
      expect(teammate.characterEidolon).toBe(6)
      expect(teammate.lightCone).toBe(LC_ALONG_THE_PASSING_SHORE)
      expect(teammate.lightConeSuperimposition).toBe(5)
      // Other teammates unaffected
      expect(state().teammates[1].characterId).toBeUndefined()
    })

    it('setTeammate produces a new teammates array reference', () => {
      const before = state().teammates
      state().setTeammate(0, { characterId: Kafka.id })
      expect(state().teammates).not.toBe(before)
    })
  })

  describe('complex actions', () => {
    it('setRelicFilterField updates a relic filter field', () => {
      state().setRelicFilterField('enhance', 15)
      expect(state().enhance).toBe(15)
    })

    it('setMainStats updates main stat filter for a part', () => {
      state().setMainStats('mainBody', ['HP%', 'ATK%'])
      expect(state().mainBody).toEqual(['HP%', 'ATK%'])
    })

    it('setSetFilters updates set filter configuration', () => {
      const display: SetFilters = {
        fourPiece: ['Musketeer of Wild Wheat' as any],
        twoPieceCombos: [],
        ornaments: ['Rutilant Arena' as any],
      }
      state().setSetFilters(display)
      expect(state().setFilters).toEqual(display)
    })

    it('setWeight updates a single scoring weight', () => {
      state().setWeight('HP%', 0.5)
      expect(state().weights['HP%']).toBe(0.5)
    })

    it('setEidolon updates character eidolon level', () => {
      state().setEidolon(6)
      expect(state().characterEidolon).toBe(6)
    })

    it('setLightCone and setLightConeSuperimposition update light cone fields', () => {
      state().setLightCone(LC_ALONG_THE_PASSING_SHORE)
      state().setLightConeSuperimposition(5)
      expect(state().lightCone).toBe(LC_ALONG_THE_PASSING_SHORE)
      expect(state().lightConeSuperimposition).toBe(5)
    })

    it('setCharacterConditionals and setLightConeConditionals update conditional maps', () => {
      state().setCharacterConditionals({ a: 1 })
      state().setLightConeConditionals({ b: true })
      expect(state().characterConditionals).toEqual({ a: 1 })
      expect(state().lightConeConditionals).toEqual({ b: true })
    })

    it('setSetConditionals replaces entire set conditionals map', () => {
      const conds = { SomeSet: [undefined, 1] } as any
      state().setSetConditionals(conds)
      expect(state().setConditionals).toEqual(conds)
    })
  })

  describe('filter reset', () => {
    it('resetFilters preserves character and light cone while resetting filter fields to defaults', () => {
      useOptimizerRequestStore.setState({
        characterId: Kafka.id,
        characterEidolon: 4,
        lightCone: LC_ALONG_THE_PASSING_SHORE,
        lightConeSuperimposition: 3,
      })

      state().setRelicFilterField('enhance', 15)
      state().setRelicFilterField('grade', 4)
      state().setMainStats('mainBody', ['HP%'])
      state().setSetFilters({ fourPiece: [Sets.MusketeerOfWildWheat as any], twoPieceCombos: [], ornaments: [] })

      state().resetFilters()

      expect(state().characterId).toBe(Kafka.id)
      expect(state().characterEidolon).toBe(4)
      expect(state().lightCone).toBe(LC_ALONG_THE_PASSING_SHORE)
      expect(state().lightConeSuperimposition).toBe(3)

      expect(state().enhance).toBe(9)
      expect(state().grade).toBe(5)
      expect(state().mainBody).toEqual([])
      expect(state().setFilters).toEqual({ fourPiece: [], twoPieceCombos: [], ornaments: [] })
    })

    it('applySuggestionFixes applies only provided fix keys without affecting other fields', () => {
      state().applySuggestionFixes({
        setFilters: { fourPiece: [], twoPieceCombos: [], ornaments: [] },
        mainBody: ['DEF%'],
      })
      expect(state().setFilters).toEqual({ fourPiece: [], twoPieceCombos: [], ornaments: [] })
      expect(state().mainBody).toEqual(['DEF%'])
      expect(state().mainFeet).toEqual([])
    })
  })

  describe('conditional actions', () => {
    it('setMainCharacterConditional updates a character conditional key', () => {
      state().setMainCharacterConditional('characterConditionals', 'ability1', true)
      expect(state().characterConditionals['ability1']).toBe(true)
    })

    it('setMainCharacterConditional updates a light cone conditional key', () => {
      state().setMainCharacterConditional('lightConeConditionals', 'passive1', 3)
      expect(state().lightConeConditionals['passive1']).toBe(3)
    })

    it('setTeammateConditional updates the correct teammate conditional', () => {
      state().setTeammateField(0, 'characterId', Kafka.id)
      state().setTeammateConditional(0, 'characterConditionals', 'dot', true)
      expect(state().teammates[0].characterConditionals['dot']).toBe(true)
      // Other teammates unaffected
      expect(state().teammates[1].characterConditionals).toEqual({})
    })

    it('setSetConditional creates or updates a set conditional tuple', () => {
      state().setSetConditional(Sets.BrokenKeel, 2)
      expect(state().setConditionals[Sets.BrokenKeel]).toEqual([undefined, 2])

      state().setSetConditional(Sets.BrokenKeel, 5)
      expect(state().setConditionals[Sets.BrokenKeel]).toEqual([undefined, 5])
    })

    it('setSetConditional does not mutate the original tuple', () => {
      state().setSetConditional(Sets.BrokenKeel, 1)
      const before = state().setConditionals[Sets.BrokenKeel]
      state().setSetConditional(Sets.BrokenKeel, 2)
      // Before should still be [undefined, 1] — not mutated
      expect(before).toEqual([undefined, 1])
    })
  })

  describe('displayToInternal immutability', () => {
    // displayToInternal must return cloned objects — downstream code mutates the returned form
    it('displayToInternal returns cloned setConditionals tuples', () => {
      state().setSetConditional(Sets.BrokenKeel, 1)
      const form = displayToInternal(state())

      form.setConditionals[Sets.BrokenKeel][1] = 999
      expect(state().setConditionals[Sets.BrokenKeel][1]).toBe(1)
    })

    it('displayToInternal returns cloned characterConditionals', () => {
      state().setCharacterConditionals({ ability1: true, ability2: 3 })
      const form = displayToInternal(state())

      form.characterConditionals['ability1'] = false
      expect(state().characterConditionals['ability1']).toBe(true)
    })

    it('displayToInternal returns cloned lightConeConditionals', () => {
      state().setLightConeConditionals({ passive1: 5 })
      const form = displayToInternal(state())

      form.lightConeConditionals['passive1'] = 999
      expect(state().lightConeConditionals['passive1']).toBe(5)
    })

    it('displayToInternal returns cloned weights', () => {
      state().setWeight('HP%', 0.5)
      const form = displayToInternal(state())

      form.weights['HP%'] = 999
      expect(state().weights['HP%']).toBe(0.5)
    })
  })

  describe('loadForm', () => {
    it('loadForm populates store state from a Form object', () => {
      state().loadForm({
        characterId: Kafka.id,
        characterEidolon: 6,
        lightCone: LC_ALONG_THE_PASSING_SHORE,
        lightConeSuperimposition: 5,
        enhance: 15,
        grade: 4,
      } as any)

      expect(state().characterId).toBe(Kafka.id)
      expect(state().characterEidolon).toBe(6)
      expect(state().lightCone).toBe(LC_ALONG_THE_PASSING_SHORE)
      expect(state().lightConeSuperimposition).toBe(5)
      expect(state().enhance).toBe(15)
      expect(state().grade).toBe(4)
    })

    it('loadForm fills missing fields with defaults from createDefaultFormState', () => {
      state().loadForm({ characterId: Kafka.id } as any)

      // Fields not in the form should be defaults
      expect(state().enhance).toBe(9)
      expect(state().grade).toBe(5)
      expect(state().includeEquippedRelics).toBe(true)
      expect(state().teammates).toHaveLength(3)
    })

    it('loadForm merges setConditionals from form with defaults for missing set keys', () => {
      const partialSetConditionals = { [Sets.BrokenKeel]: [undefined, 99] } as any
      state().loadForm({ setConditionals: partialSetConditionals } as any)

      // The provided key should be present
      expect(state().setConditionals[Sets.BrokenKeel]).toEqual([undefined, 99])
      // Other sets should have defaults (from createDefaultFormState)
      const keys = Object.keys(state().setConditionals)
      expect(keys.length).toBeGreaterThan(1)
    })
  })
})
