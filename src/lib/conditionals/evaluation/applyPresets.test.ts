import { Pela } from 'lib/conditionals/character/1100/Pela'
import { ImbibitorLunae } from 'lib/conditionals/character/1200/ImbibitorLunae'
import { Acheron } from 'lib/conditionals/character/1300/Acheron'
import { MortenaxBlade } from 'lib/conditionals/character/1500/MortenaxBlade'
import {
  applyScoringMetadataPresets,
  applyTeammateConditionalPresets,
} from 'lib/conditionals/evaluation/applyPresets'
import { Sets } from 'lib/constants/constants'
import {
  defaultSetConditionals,
  getDefaultForm,
} from 'lib/optimization/defaultForm'
import { Metadata } from 'lib/state/metadataInitializer'
import { clone } from 'lib/utils/objectUtils'
import { ExEidolon } from 'types/character'
import type { Form } from 'types/form'
import {
  describe,
  expect,
  it,
} from 'vitest'

Metadata.initialize()

function buildPelaForm() {
  return {
    characterId: Pela.id,
    setConditionals: clone(defaultSetConditionals),
  } as Form
}

describe('applyPresets', () => {
  it('does not apply teammate-gated scoring metadata presets without matching teammates', () => {
    const form = buildPelaForm()

    applyScoringMetadataPresets(form, [])

    expect(form.setConditionals[Sets.TheAshblazingGrandDuke][1]).toBe(
      defaultSetConditionals[Sets.TheAshblazingGrandDuke][1],
    )
  })

  it('applies teammate-gated scoring metadata presets with matching teammates', () => {
    const form = buildPelaForm()

    applyScoringMetadataPresets(form, [{ id: MortenaxBlade.id, eidolon: 2 }])

    expect(form.setConditionals[Sets.TheAshblazingGrandDuke][1]).toBe(5)
  })

  describe.each([Acheron, ImbibitorLunae])('Ashblazing presets for $id', (character) => {
    const duke = Sets.TheAshblazingGrandDuke
    const mortenaxE2 = { id: MortenaxBlade.id, eidolon: 2 }

    it('starts at zero stacks without EX1 and eight with EX1', () => {
      expect(getDefaultForm(character).setConditionals[duke][1]).toBe(0)
      expect(getDefaultForm(character, ExEidolon.EX1).setConditionals[duke][1]).toBe(8)
    })

    it('grants stacks at EX0 only while E2 or higher Mortenax is on the team', () => {
      const form = getDefaultForm(character, 0)
      applyScoringMetadataPresets(form, [{ id: MortenaxBlade.id, eidolon: 1 }])
      expect(form.setConditionals[duke][1]).toBe(0)

      applyTeammateConditionalPresets(form, [mortenaxE2])
      expect(form.setConditionals[duke][1]).toBe(8)

      applyTeammateConditionalPresets(form, [])
      expect(form.setConditionals[duke][1]).toBe(0)
    })

    it('keeps the EX1 stacks after removing Mortenax', () => {
      const form = getDefaultForm(character, ExEidolon.EX1)
      applyTeammateConditionalPresets(form, [mortenaxE2])
      applyTeammateConditionalPresets(form, [])
      expect(form.setConditionals[duke][1]).toBe(8)
    })
  })

  it('preserves manual changes to unrelated presets when teammates change', () => {
    const form = getDefaultForm(Acheron, ExEidolon.EX1)
    expect(form.setConditionals[Sets.PioneerDiverOfDeadWaters][1]).toBe(4)
    form.setConditionals[Sets.PioneerDiverOfDeadWaters][1] = 1

    applyTeammateConditionalPresets(form, [{ id: MortenaxBlade.id, eidolon: 2 }])
    expect(form.setConditionals[Sets.PioneerDiverOfDeadWaters][1]).toBe(1)
  })
})
