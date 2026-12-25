// @vitest-environment jsdom
import { Herta } from 'lib/conditionals/character/1000/Herta'
import { Topaz } from 'lib/conditionals/character/1100/Topaz'
import { Feixiao } from 'lib/conditionals/character/1200/Feixiao'
import { March7thImaginary } from 'lib/conditionals/character/1200/March7thImaginary'
import { Sushang } from 'lib/conditionals/character/1200/Sushang'
import { Yanqing } from 'lib/conditionals/character/1200/Yanqing'
import { applySpdPreset } from 'lib/conditionals/evaluation/applyPresets'
import { WorrisomeBlissful } from 'lib/conditionals/lightcone/5star/WorrisomeBlissful'
import { Sets } from 'lib/constants/constants'
import { initializeComboState } from 'lib/optimization/combo/comboInitializers'
import { getDefaultForm } from 'lib/optimization/defaultForm'
import { upsertCharacterFromForm } from 'lib/services/persistenceService'
import { generateFullDefaultForm } from 'lib/simulations/utils/benchmarkForm'
import { Metadata } from 'lib/state/metadataInitializer'
import { useCharacterStore } from 'lib/stores/character/characterStore'
import { displayToInternal } from 'lib/stores/optimizerForm/optimizerFormConversions'
import { computeLoadForm } from 'lib/stores/optimizerForm/optimizerFormStoreActions'
import { useOptimizerRequestStore } from 'lib/stores/optimizerForm/useOptimizerRequestStore'
import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

Metadata.initialize()

const pioneer = Sets.PioneerDiverOfDeadWaters
const state = useOptimizerRequestStore.getState

beforeEach(() => {
  useCharacterStore.setState(useCharacterStore.getInitialState())
  useOptimizerRequestStore.setState(useOptimizerRequestStore.getInitialState())
})

describe('Pioneer recommended presets', () => {
  it.each([
    { name: 'Feixiao', id: Feixiao.id, eidolon: 0, rank: 1, expected: 4 },
    { name: 'Feixiao', id: Feixiao.id, eidolon: 0, rank: 5, expected: 4 },
    { name: 'Yanqing', id: Yanqing.id, eidolon: 0, rank: 1, expected: 4 },
    { name: 'Hunt March', id: March7thImaginary.id, eidolon: 1, rank: 1, expected: 2 },
    { name: 'Hunt March', id: March7thImaginary.id, eidolon: 2, rank: 1, expected: 4 },
    { name: 'Sushang', id: Sushang.id, eidolon: 0, rank: 1, expected: 2 },
    { name: 'Herta', id: Herta.id, eidolon: 0, rank: 1, expected: 2 },
  ])('selects $expected for $name E$eidolon with Worrisome, Blissful S$rank', ({ id, eidolon, rank, expected }) => {
    state().loadForm(generateFullDefaultForm(id, WorrisomeBlissful.id, eidolon, rank))
    applySpdPreset(0, id)
    expect(state().setConditionals[pioneer][1]).toBe(expected)
  })

  it('keeps Topaz’s innate debuff preset without a light cone', () => {
    state().loadForm(getDefaultForm(Topaz))
    applySpdPreset(0, Topaz.id)
    expect(state().setConditionals[pioneer][1]).toBe(4)
  })

  it('does not credit Feixiao for a teammate wearing Worrisome, Blissful', () => {
    const form = generateFullDefaultForm(Feixiao.id, Feixiao.defaultLightCone, 0, 1)
    form.teammate0 = generateFullDefaultForm(Topaz.id, WorrisomeBlissful.id, 0, 1, true)
    state().loadForm(form)
    applySpdPreset(0, Feixiao.id)
    expect(state().setConditionals[pioneer][1]).toBe(2)
  })

  it('treats the enhanced benchmark preset as the default in the combo editor', () => {
    const form = generateFullDefaultForm(Feixiao.id, WorrisomeBlissful.id, 0, 1)
    expect(form.setConditionals[pioneer][1]).toBe(4)
    expect(initializeComboState(form, false).comboCharacter.displayedRelicSets).not.toContain(pioneer)
    form.setConditionals[pioneer][1] = 2
    expect(initializeComboState(form, false).comboCharacter.displayedRelicSets).toContain(pioneer)
  })
})

describe('Pioneer optimizer updates', () => {
  it('updates automatic values on import and rescan while respecting saved settings', () => {
    const characterId = Yanqing.id
    const imported = upsertCharacterFromForm({ characterId, lightCone: WorrisomeBlissful.id })
    const rescanned = upsertCharacterFromForm({ characterId, lightCone: Yanqing.defaultLightCone })
    expect(imported.form.setConditionals[pioneer][1]).toBe(4)
    expect(rescanned.form.setConditionals[pioneer][1]).toBe(2)

    // Older saves can contain a manual value without recording how it was selected.
    const manual = getDefaultForm(Yanqing)
    manual.setConditionals[pioneer][1] = 4
    upsertCharacterFromForm(manual)
    const updated = upsertCharacterFromForm({ characterId, lightCone: WorrisomeBlissful.id })
    expect(updated.form.setConditionals[pioneer][1]).toBe(4)
    const restored = upsertCharacterFromForm({ characterId, lightCone: Yanqing.defaultLightCone })
    expect(restored.form.setConditionals[pioneer][1]).toBe(4)
  })

  it('refreshes Character builds and keeps explicit Optimizer build settings', () => {
    const form = getDefaultForm(Feixiao)
    const lightCone = WorrisomeBlissful.id
    expect(computeLoadForm(form, { lightCone }).setConditionals[pioneer][1]).toBe(4)
    expect(computeLoadForm(form, { lightCone, setConditionals: form.setConditionals }).setConditionals[pioneer][1]).toBe(2)
  })

  it('updates only Pioneer when swapping light cones', () => {
    state().loadForm(generateFullDefaultForm(Feixiao.id, Feixiao.defaultLightCone, 0, 1))
    state().setSetConditional(Sets.TheAshblazingGrandDuke, 5)
    state().setLightCone(WorrisomeBlissful.id)
    expect(state().setConditionals[pioneer][1]).toBe(4)
    state().setLightCone(Feixiao.defaultLightCone)
    expect(state().setConditionals[pioneer][1]).toBe(2)
    expect(state().setConditionals[Sets.TheAshblazingGrandDuke][1]).toBe(5)
  })

  it('tracks Hunt March gaining and losing her E2 follow-up', () => {
    state().loadForm(generateFullDefaultForm(March7thImaginary.id, WorrisomeBlissful.id, 1, 1))
    state().setEidolon(2)
    expect(state().setConditionals[pioneer][1]).toBe(4)
    state().setEidolon(1)
    expect(state().setConditionals[pioneer][1]).toBe(2)
  })

  it.each([
    { original: Yanqing.defaultLightCone, other: WorrisomeBlissful.id, manual: 4, automatic: 2 },
    { original: WorrisomeBlissful.id, other: Yanqing.defaultLightCone, manual: 2, automatic: 4 },
  ])('keeps Yanqing’s manual Pioneer value of $manual across a round trip until presets are reapplied', ({ original, other, manual, automatic }) => {
    state().loadForm(generateFullDefaultForm(Yanqing.id, original, 0, 1))
    state().setSetConditional(pioneer, manual)
    state().setLightCone(other)
    expect(state().setConditionals[pioneer][1]).toBe(manual)
    state().setLightCone(original)
    expect(state().setConditionals[pioneer][1]).toBe(manual)

    applySpdPreset(0, Yanqing.id)
    expect(state().setConditionals[pioneer][1]).toBe(automatic)
    state().setLightCone(other)
    expect(state().setConditionals[pioneer][1]).toBe(manual)
    state().setLightCone(original)
    expect(state().setConditionals[pioneer][1]).toBe(automatic)
  })

  it('remembers a manual choice after saving and reloading at a matching default', () => {
    state().loadForm(generateFullDefaultForm(March7thImaginary.id, WorrisomeBlissful.id, 2, 1))
    state().setSetConditional(pioneer, 3)
    state().setSetConditional(pioneer, 4)
    const saved = JSON.stringify(displayToInternal(state()))
    state().loadForm(JSON.parse(saved))
    state().setEidolon(1)
    expect(state().setConditionals[pioneer][1]).toBe(4)
  })

  it('preserves a manual Pioneer selection until recommended presets are reapplied', () => {
    state().loadForm(getDefaultForm(Feixiao))
    state().setSetConditional(pioneer, 3)
    state().setLightCone(WorrisomeBlissful.id)
    expect(state().setConditionals[pioneer][1]).toBe(3)
    applySpdPreset(0, Feixiao.id)
    expect(state().setConditionals[pioneer][1]).toBe(4)
  })
})
