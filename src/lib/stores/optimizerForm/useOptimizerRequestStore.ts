import { getSupportedFlags } from 'lib/conditionals/exEidolons'
import { getCharacterConfig } from 'lib/conditionals/resolver/characterConfigRegistry'
import type { SetConditionals } from 'lib/optimization/combo/comboTypes'
import type { ComboType } from 'lib/optimization/rotation/comboType'
import { type TurnAbilityName } from 'lib/optimization/rotation/turnAbilityConfig'
import { type SortOption } from 'lib/optimization/sortOptions'
import type {
  SetsOrnaments,
  SetsRelics,
} from 'lib/sets/setConfigRegistry'
import { blankSimRequest } from 'lib/simulations/utils/requestUtils'
import { createTabAwareStore } from 'lib/stores/infrastructure/createTabAwareStore'
import {
  normalizeExState,
} from 'lib/stores/optimizerForm/optimizerExState'
import {
  createDefaultFormState,
  createDefaultTeammate,
} from 'lib/stores/optimizerForm/optimizerFormDefaults'
import {
  computeApplySuggestionFixes,
  computeLoadForm,
  computeResetFilters,
  computeSetMainCharacterConditional,
  computeSetSetConditional,
  computeSetTeammateConditional,
  type SuggestionFixes,
} from 'lib/stores/optimizerForm/optimizerFormStoreActions'
import {
  type EnemyConfigFields,
  type MainStatPart,
  type OptimizerRequestState,
  type RatingFilterState,
  type RelicFilterFields,
  type StatFilterState,
  type StatSimType,
  type TeammateState,
} from 'lib/stores/optimizerForm/optimizerFormTypes'
import { type SetFilters } from 'lib/stores/optimizerForm/setFilterTypes'
import {
  type CharacterId,
  type Eidolon,
  type ExFlags,
} from 'types/character'
import { type ConditionalValueMap } from 'types/conditionals'
import {
  type CombatBuff,
  type CombatBuffGroup,
  CombatBuffType,
  type Form,
} from 'types/form'
import {
  type LightConeId,
  type SuperImpositionLevel,
} from 'types/lightCone'
import {
  type MemoDisplay,
  type StatDisplay,
} from 'types/store'

export type MainConditionalType = 'characterConditionals' | 'lightConeConditionals'
export type TeammateConditionalType = 'characterConditionals' | 'lightConeConditionals'

type OptimizerRequestActions = {
  // Simple setters (Task 8)
  setStatFilter: (key: keyof StatFilterState, value: number | undefined) => void,
  setRatingFilter: (key: keyof RatingFilterState, value: number | undefined) => void,
  addCombatBuff: (buff: CombatBuff | CombatBuffGroup) => void,
  nameCombatBuff: (id: string, name: string) => void,
  removeCombatBuff: (id: string) => void,
  toggleCombatBuff: (id: string) => void,
  clearCombatBuffs: () => void,
  setCombatBuffs: (buffs: OptimizerRequestState['combatBuffs']) => void,
  setEnemyField: <K extends keyof EnemyConfigFields>(key: K, value: EnemyConfigFields[K]) => void,
  setStatDisplay: (display: StatDisplay) => void,
  setMemoDisplay: (display: MemoDisplay) => void,
  setComboStateJson: (json: string) => void,
  setComboType: (type: ComboType) => void,
  setComboTurnAbilities: (abilities: TurnAbilityName[]) => void,
  setComboPreprocessor: (enabled: boolean) => void,
  setDeprioritizeBuffs: (enabled: boolean) => void,
  setResultSort: (sort: keyof typeof SortOption | undefined) => void,
  setResultsLimit: (limit: number) => void,
  setStatSim: (sim: OptimizerRequestState['statSim']) => void,
  updateStatSimField: (simType: StatSimType, field: string, value: unknown) => void,
  setTeammateField: <K extends keyof TeammateState>(index: 0 | 1 | 2, key: K, value: TeammateState[K]) => void,
  setTeammate: (index: 0 | 1 | 2, fields: Partial<TeammateState>) => void,

  // Complex actions (Task 10)
  setRelicFilterField: <K extends keyof RelicFilterFields>(key: K, value: RelicFilterFields[K]) => void,
  setMainStats: (part: MainStatPart, stats: string[]) => void,
  setSetFilters: (display: SetFilters) => void,
  removeFourPieceFilter: (name: SetsRelics) => void,
  removeTwoPieceComboFilter: (index: number) => void,
  removeOrnamentFilter: (name: SetsOrnaments) => void,
  setWeight: (stat: keyof OptimizerRequestState['weights'], value: number) => void,
  setEidolon: (eidolon: Eidolon) => void,
  setEx: (mask: ExFlags) => void,
  setLightCone: (lcId: LightConeId | undefined) => void,
  setLightConeSuperimposition: (si: SuperImpositionLevel) => void,
  setCharacterConditionals: (conds: ConditionalValueMap) => void,
  setLightConeConditionals: (conds: ConditionalValueMap) => void,
  setSetConditionals: (conds: SetConditionals) => void,
  clearTeammate: (index: 0 | 1 | 2) => void,
  clearTeammateLightCone: (index: 0 | 1 | 2) => void,
  resetFilters: () => void,
  applySuggestionFixes: (fixes: SuggestionFixes) => void,
  setCharacterId: (id: CharacterId | undefined) => void,
  setMainCharacterConditional: (condType: MainConditionalType, key: string, value: boolean | number) => void,
  setTeammateConditional: (teammateIndex: 0 | 1 | 2, condType: TeammateConditionalType, key: string, value: boolean | number) => void,
  setSetConditional: (key: string, value: boolean | number) => void,
  loadForm: (form: Form) => void,
}

type OptimizerRequestStore = OptimizerRequestState & OptimizerRequestActions

export const useOptimizerRequestStore = createTabAwareStore<OptimizerRequestStore>((set) => ({
  ...createDefaultFormState(),

  // ---- Simple setters (Task 8) ----

  setStatFilter: (key, value) =>
    set((state) => ({
      statFilters: { ...state.statFilters, [key]: value },
    })),

  setRatingFilter: (key, value) =>
    set((state) => ({
      ratingFilters: { ...state.ratingFilters, [key]: value },
    })),

  addCombatBuff: (buff) => {
    if (buff.type === CombatBuffType.Group) {
      set((state) => {
        const lastGroupIdx = state.combatBuffs.findLastIndex((b) => b.type === CombatBuffType.Group)
        const idx = lastGroupIdx === -1 ? 0 : lastGroupIdx
        const combatBuffs = state.combatBuffs.toSpliced(idx, 0, buff)
        return { combatBuffs }
      })
    } else {
      set((state) => ({ combatBuffs: [...state.combatBuffs, buff] }))
    }
  },

  nameCombatBuff: (id, name) => {
    set((state) => {
      return {
        // only need to iterate top level buffs since only groups have names
        combatBuffs: state.combatBuffs.map((b) => {
          if (b.id !== id) return b
          return { ...b, name }
        }),
      }
    })
  },

  removeCombatBuff: (id) => {
    set((state) => {
      const { combatBuffs } = state
      const buffs = [...combatBuffs]
      let idxToRemove
      for (let i = 0; i < buffs.length; i++) {
        const buff = buffs[i]
        if (buff.id === id) {
          idxToRemove = i
          break
        }
        if (buff.type === CombatBuffType.Group) {
          const idxToRemove = buff.buffs.findIndex((b) => b.id === id)
          if (idxToRemove !== -1) {
            buffs[i] = { ...buff, buffs: buff.buffs.toSpliced(idxToRemove, 1) }
            break
          }
        }
      }
      if (idxToRemove !== undefined) {
        buffs.splice(idxToRemove, 1)
      }
      return { combatBuffs: buffs }
    })
  },

  toggleCombatBuff: (id) => {
    set((state) => {
      return {
        combatBuffs: state.combatBuffs.map((b) => {
          if (b.id === id) return { ...b, disabled: !b.disabled }
          if (b.type !== CombatBuffType.Group) return b
          const buffIdx = b.buffs.findIndex((b) => b.id === id)
          if (buffIdx === -1) return b
          const buff = b.buffs[buffIdx]
          return { ...b, buffs: b.buffs.toSpliced(buffIdx, 1, { ...buff, disabled: !buff.disabled }) }
        }),
      }
    })
  },

  clearCombatBuffs: () => set({ combatBuffs: [] }),

  setCombatBuffs: (combatBuffs) => set({ combatBuffs }),

  setEnemyField: (key, value) => set({ [key]: value }),

  setStatDisplay: (display) => set({ statDisplay: display }),

  setMemoDisplay: (display) => set({ memoDisplay: display }),

  setComboStateJson: (json) => set({ comboStateJson: json }),

  setComboType: (type) => set({ comboType: type }),

  setComboTurnAbilities: (abilities) => set({ comboTurnAbilities: abilities }),

  setComboPreprocessor: (enabled) => set({ comboPreprocessor: enabled }),

  setDeprioritizeBuffs: (enabled) => set({ deprioritizeBuffs: enabled }),

  setResultSort: (sort) => set({ resultSort: sort }),

  setResultsLimit: (limit) => set({ resultsLimit: limit }),

  setStatSim: (sim) => set({ statSim: sim }),

  updateStatSimField: (simType, field, value) =>
    set((state) => {
      const current = state.statSim ?? { key: '', benchmarks: blankSimRequest(), substatRolls: blankSimRequest() }
      const simSection = current[simType] ?? {}
      return {
        statSim: {
          ...current,
          [simType]: {
            ...simSection,
            [field]: value,
          },
        },
      }
    }),

  setTeammateField: (index, key, value) =>
    set((state) => {
      if (state.teammates[index][key] === value) return state
      const teammates: [TeammateState, TeammateState, TeammateState] = [...state.teammates]
      teammates[index] = { ...teammates[index], [key]: value }
      if (key === 'characterEx') {
        const teammate = teammates[index]
        const supportedFlags = teammate.characterId ? getCharacterConfig(teammate.characterId)?.supportedExFlags ?? 0 : 0
        teammate.characterEx = getSupportedFlags(teammate.characterEx, supportedFlags)
        if (teammate.characterEx === state.teammates[index].characterEx) return state

        return normalizeExState({ ...state, teammates })
      }

      return { teammates }
    }),

  setTeammate: (index, fields) =>
    set((state) => {
      const teammates: [TeammateState, TeammateState, TeammateState] = [...state.teammates]
      teammates[index] = { ...teammates[index], ...fields }
      return { teammates }
    }),

  // ---- Complex actions (Task 10) ----

  setRelicFilterField: (key, value) => set({ [key]: value }),

  setMainStats: (part, stats) => set({ [part]: stats }),

  setSetFilters: (display) => set({ setFilters: display }),

  removeFourPieceFilter: (name) =>
    set((state) => ({
      setFilters: { ...state.setFilters, fourPiece: state.setFilters.fourPiece.filter((s) => s !== name) },
    })),

  removeTwoPieceComboFilter: (index) =>
    set((state) => ({
      setFilters: { ...state.setFilters, twoPieceCombos: state.setFilters.twoPieceCombos.filter((_, i) => i !== index) },
    })),

  removeOrnamentFilter: (name) =>
    set((state) => ({
      setFilters: { ...state.setFilters, ornaments: state.setFilters.ornaments.filter((s) => s !== name) },
    })),

  setWeight: (stat, value) =>
    set((state) => ({
      weights: { ...state.weights, [stat]: value },
    })),

  setEidolon: (eidolon) => set({ characterEidolon: eidolon }),
  setEx: (mask) =>
    set((state) => {
      const supportedFlags = state.characterId ? getCharacterConfig(state.characterId)?.supportedExFlags ?? 0 : 0
      const characterEx = getSupportedFlags(mask, supportedFlags)
      if (state.characterEx === characterEx) return state
      return normalizeExState({ ...state, characterEx })
    }),

  setLightCone: (lcId) => set({ lightCone: lcId }),

  setLightConeSuperimposition: (si) => set({ lightConeSuperimposition: si }),

  setCharacterConditionals: (conds) => set({ characterConditionals: conds }),

  setLightConeConditionals: (conds) => set({ lightConeConditionals: conds }),

  setSetConditionals: (conds) => set({ setConditionals: conds }),

  clearTeammate: (index) =>
    set((state) => {
      const teammates: [TeammateState, TeammateState, TeammateState] = [...state.teammates]
      teammates[index] = createDefaultTeammate()
      return { teammates }
    }),

  clearTeammateLightCone: (index) =>
    set((state) => {
      const teammates: [TeammateState, TeammateState, TeammateState] = [...state.teammates]
      teammates[index] = {
        ...teammates[index],
        lightCone: undefined,
        lightConeSuperimposition: 1,
        lightConeConditionals: {},
      }
      return { teammates }
    }),

  resetFilters: () => set((state) => computeResetFilters(state)),

  applySuggestionFixes: (fixes) => set((state) => computeApplySuggestionFixes(state, fixes)),

  setCharacterId: (id) => set((state) => state.characterId === id ? state : { characterId: id }),

  loadForm: (form) => set(() => computeLoadForm(form)),

  setMainCharacterConditional: (condType, key, value) => set((state) => computeSetMainCharacterConditional(state, condType, key, value)),

  setTeammateConditional: (teammateIndex, condType, key, value) => set((state) => computeSetTeammateConditional(state, teammateIndex, condType, key, value)),

  setSetConditional: (key, value) => set((state) => computeSetSetConditional(state, key, value)),
}))
