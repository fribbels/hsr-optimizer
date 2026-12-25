// @vitest-environment jsdom
import { Herta } from 'lib/conditionals/character/1000/Herta'
import { Kafka } from 'lib/conditionals/character/1000/Kafka'
import { Bronya } from 'lib/conditionals/character/1100/Bronya'
import { Pela } from 'lib/conditionals/character/1100/Pela'
import { FuXuan } from 'lib/conditionals/character/1200/FuXuan'
import { ImbibitorLunae } from 'lib/conditionals/character/1200/ImbibitorLunae'
import { Jingliu } from 'lib/conditionals/character/1200/Jingliu'
import { Acheron } from 'lib/conditionals/character/1300/Acheron'
import { MortenaxBlade } from 'lib/conditionals/character/1500/MortenaxBlade'
import { TrailblazerHarmonyStelle } from 'lib/conditionals/character/8000/TrailblazerHarmony'
import {
  Parts,
  Sets,
  Stats,
} from 'lib/constants/constants'
import {
  DefaultSettingOptions,
  SettingOptions,
} from 'lib/constants/settingsConstants'
import { ReliquaryArchiverParser } from 'lib/importer/importConfig'
import { getDefaultForm } from 'lib/optimization/defaultForm'
import {
  loadSaveData,
  mergePartialRelics,
  mergeRelics,
  resetAll,
  upsertCharacterFromForm,
} from 'lib/services/persistenceService'
import { Metadata } from 'lib/state/metadataInitializer'
import {
  savedSessionDefaults,
  useGlobalStore,
} from 'lib/stores/app/appStore'
import {
  getCharacters,
  useCharacterStore,
} from 'lib/stores/character/characterStore'
import { useOptimizerDisplayStore } from 'lib/stores/optimizerUI/useOptimizerDisplayStore'
import {
  getRelicById,
  getRelics,
  useRelicStore,
} from 'lib/stores/relic/relicStore'
import {
  getScoringMetadata,
  useScoringStore,
} from 'lib/stores/scoring/scoringStore'
import { useScannerState } from 'lib/tabs/tabImport/scannerStore'
import { OptimizerMenuIds } from 'lib/tabs/tabOptimizer/optimizerForm/layout/optimizerMenuIds'
import type {
  Character,
  CharacterId,
} from 'types/character'
import type {
  Form,
  ImportedCharacterForm,
} from 'types/form'
import type { LightConeId } from 'types/lightCone'
import type { ScoringMetadata } from 'types/metadata'
import type { Relic } from 'types/relic'
import { BuildSource } from 'types/savedBuild'
import type {
  HsrOptimizerSaveFormat,
  UserSettings,
} from 'types/store'
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

// ---- Mocks ----

vi.mock('lib/state/saveState', () => ({
  SaveState: { delayedSave: vi.fn(), permitEmptySave: vi.fn() },
}))

vi.mock('lib/tabs/tabOptimizer/optimizerForm/optimizerFormActions', () => ({
  recalculatePermutations: vi.fn(),
}))

// ---- Initialize metadata ----

Metadata.initialize()

// ---- Constants ----

const RELIC_HEAD_OLD = 'a1111111-1111-1111-1111-111111111111'
const RELIC_HEAD_NEW = 'b2222222-2222-2222-2222-222222222222'
const RELIC_BODY_OLD = 'c3333333-3333-3333-3333-333333333333'
const RELIC_BODY_NEW = 'd4444444-4444-4444-4444-444444444444'
const RELIC_FEET = 'e5555555-5555-5555-5555-555555555555'

const RELIC_HEAD_DUP = 'g7777777-7777-7777-7777-777777777777'
const STALE_CHARACTER_ID = '9999' as CharacterId
// Jingliu's reworked variant, which supersedes the bare 1212 id
const REWORKED_JINGLIU_ID = '1212b1' as CharacterId

// ---- Factories ----

function makeRelic(overrides: Partial<Relic> = {}): Relic {
  return {
    id: RELIC_HEAD_OLD,
    set: Sets.MusketeerOfWildWheat,
    part: Parts.Head,
    grade: 5,
    enhance: 15,
    equippedBy: undefined,
    verified: false,
    ageIndex: 0,
    weightScore: 0,
    initialRolls: 0,
    main: { stat: Stats.HP, value: 705 },
    augmentedStats: {} as Relic['augmentedStats'],
    substats: [
      { stat: Stats.ATK, value: 38 },
      { stat: Stats.DEF, value: 38 },
      { stat: Stats.HP_P, value: 4.3 },
      { stat: Stats.ATK_P, value: 4.3 },
    ],
    previewSubstats: [],
    ...overrides,
  }
}

function makeCharacter(overrides: Partial<Character> = {}): Character {
  return {
    id: Kafka.id,
    equipped: {},
    form: { characterId: Kafka.id } as Form,
    builds: [],
    ...overrides,
  }
}

function emptySaveData(overrides: Partial<HsrOptimizerSaveFormat> = {}): HsrOptimizerSaveFormat {
  return {
    relics: [],
    characters: [],
    ...overrides,
  }
}

// ---- Reset ----

beforeEach(() => {
  useRelicStore.setState(useRelicStore.getInitialState())
  useCharacterStore.setState(useCharacterStore.getInitialState())
  useScoringStore.setState(useScoringStore.getInitialState())
  useScannerState.setState(useScannerState.getInitialState())
  useOptimizerDisplayStore.setState(useOptimizerDisplayStore.getInitialState())
  useGlobalStore.setState({
    settings: DefaultSettingOptions,
    savedSession: savedSessionDefaults,
  })
})

// ---- Tests ----

describe('EX import ownership', () => {
  it('preserves absent import ownership but accepts an explicit zero', () => {
    const importForm = (mask?: number): ImportedCharacterForm => {
      return {
        characterId: Kafka.id,
        characterEx: mask,
      }
    }
    const initial = importForm(1)
    upsertCharacterFromForm(initial)
    const absent = importForm()
    expect(absent.characterEx).toBeUndefined()
    expect(upsertCharacterFromForm(absent).form.characterEx).toBe(1)
    const disabled = importForm(0)
    expect(upsertCharacterFromForm(disabled).form.characterEx).toBe(0)
  })

  it('initializes a fresh import without EX as off', () => {
    const imported = upsertCharacterFromForm({ characterId: Kafka.id })
    expect(imported.form.characterEx).toBe(0)
  })

  it.each([
    { characterEx: undefined, stacks: 0 },
    { characterEx: 1, stacks: 8 },
  ])('initializes $stacks Ashblazing stacks on first import of Acheron', ({ characterEx, stacks }) => {
    const imported = upsertCharacterFromForm({ characterId: Acheron.id, characterEx })
    expect(imported.form.setConditionals[Sets.TheAshblazingGrandDuke][1]).toBe(stacks)
  })

  it.each([Acheron, ImbibitorLunae])('refreshes automatic stacks on EX edits and reimports for $id', ({ id: characterId }) => {
    const duke = Sets.TheAshblazingGrandDuke
    const original = upsertCharacterFromForm({ characterId, characterEx: 0 })
    const enabled = upsertCharacterFromForm({ characterId, characterEx: 1 })
    const disabled = upsertCharacterFromForm({ characterId, characterEx: 0 })

    expect(original.form.setConditionals[duke][1]).toBe(0)
    expect(enabled.form.setConditionals[duke][1]).toBe(8)
    expect(disabled.form.setConditionals[duke][1]).toBe(0)
  })

  it('preserves the Mortenax E2 preset when a rescan removes EX1', () => {
    const form = getDefaultForm(ImbibitorLunae, 1)
    form.teammate1 = { ...form.teammate1, characterId: MortenaxBlade.id, characterEidolon: 2 }
    upsertCharacterFromForm(form)
    const updated = upsertCharacterFromForm({ characterId: ImbibitorLunae.id, characterEx: 0 })
    expect(updated.form.setConditionals[Sets.TheAshblazingGrandDuke][1]).toBe(8)
  })

  it('respects explicit incoming set values even when the previous stacks were automatic', () => {
    upsertCharacterFromForm({ characterId: Acheron.id, characterEx: 0 })
    const form = getDefaultForm(Acheron, 1)
    form.setConditionals[Sets.TheAshblazingGrandDuke][1] = 0
    expect(upsertCharacterFromForm(form).form.setConditionals[Sets.TheAshblazingGrandDuke][1]).toBe(0)
  })

  it('preserves manually set Ashblazing stacks when reimporting with EX1', () => {
    const form = getDefaultForm(Acheron)
    form.setConditionals[Sets.TheAshblazingGrandDuke][1] = 3
    upsertCharacterFromForm(form)

    const updated = upsertCharacterFromForm({ characterId: Acheron.id, characterEx: 1 })
    expect(updated.form.setConditionals[Sets.TheAshblazingGrandDuke][1]).toBe(3)
  })

  it.each([undefined, 1])('scanner import characters without an affinitive_eidolon preserve saved EX or initialize a new character (%s)', (savedEx) => {
    if (savedEx != null) upsertCharacterFromForm({ ...getDefaultForm({ id: Acheron.id }), characterEx: savedEx })
    const parsed = ReliquaryArchiverParser.parseCharacter(
      {
        id: Acheron.id,
        name: 'Acheron',
        path: 'Nihility',
        level: 80,
        ascension: 6,
        eidolon: 0,
      },
      {},
      [],
    )
    if (!parsed) throw new Error('Scanner character was not parsed')
    expect(parsed).not.toHaveProperty('characterEx')
    mergeRelics([], [parsed])
    expect(getCharacters()[0].form.characterEx).toBe(savedEx ?? 0)
    expect(parsed).not.toHaveProperty('characterEx')
  })

  it.each([undefined, 2])('scanner import characters with an affinitive_eidolon overwrite saved EX (%s)', (savedEx) => {
    if (savedEx != null) upsertCharacterFromForm({ ...getDefaultForm({ id: Acheron.id }), characterEx: savedEx })
    let parsed = ReliquaryArchiverParser.parseCharacter(
      {
        id: Acheron.id,
        name: 'Acheron',
        path: 'Nihility',
        level: 80,
        ascension: 6,
        eidolon: 0,
        affinitive_eidolons: [130801],
      },
      {},
      [],
    )
    if (!parsed) throw new Error('Scanner character was not parsed')
    expect(parsed.characterEx).toBe(1)
    mergeRelics([], [parsed])
    expect(getCharacters()[0].form.characterEx).toBe(1)
    expect(getCharacters()[0].form.setConditionals[Sets.TheAshblazingGrandDuke][1]).toBe(8)
    expect(parsed.characterEx).toBe(1)

    parsed = ReliquaryArchiverParser.parseCharacter(
      {
        id: Acheron.id,
        name: 'Acheron',
        path: 'Nihility',
        level: 80,
        ascension: 6,
        eidolon: 0,
        affinitive_eidolons: [],
      },
      {},
      [],
    )
    if (!parsed) throw new Error('Scanner character was not parsed')
    expect(parsed.characterEx).toBe(0)
    mergeRelics([], [parsed])
    expect(getCharacters()[0].form.characterEx).toBe(0)
    expect(getCharacters()[0].form.setConditionals[Sets.TheAshblazingGrandDuke][1]).toBe(0)
    expect(parsed.characterEx).toBe(0)
  })

  it.each([undefined, 0, 1])('Showcase imports copy the form EX setting (%s)', async (characterEx) => {
    const { CharacterConverter } = await import('lib/importer/characterConverter')
    const { importShowcaseCharacters } = await import('lib/tabs/tabShowcase/showcaseTabController')
    const { useShowcaseTabStore } = await import('lib/tabs/tabShowcase/useShowcaseTabStore')
    upsertCharacterFromForm({ ...getDefaultForm({ id: Kafka.id }), characterEx: 1 })
    const converted = CharacterConverter.convert({ avatarId: Kafka.id, characterEx })
    expect(converted.form.characterEx).toBe(characterEx ?? 0)
    useShowcaseTabStore.getState().setFetchResult([converted])
    importShowcaseCharacters('multiCharacter')
    expect(getCharacters()[0].form.characterEx).toBe(characterEx ?? 0)
  })

  it.each([0, 1])('imports a manually edited Showcase EX setting (%s)', async (characterEx) => {
    const { CharacterConverter } = await import('lib/importer/characterConverter')
    const { handleCharacterModalOk, importShowcaseCharacters } = await import('lib/tabs/tabShowcase/showcaseTabController')
    const { useShowcaseTabStore } = await import('lib/tabs/tabShowcase/useShowcaseTabStore')
    upsertCharacterFromForm({ ...getDefaultForm({ id: Acheron.id }), characterEx: 1 - characterEx })
    const converted = CharacterConverter.convert({ avatarId: Acheron.id, equipment: { tid: '23024', rank: 1, level: 80 } })
    useShowcaseTabStore.getState().setFetchResult([converted])
    expect(handleCharacterModalOk({ ...converted.form, characterEx })).toBe(true)
    importShowcaseCharacters('singleCharacter')
    expect(getCharacters()[0].form.characterEx).toBe(characterEx)
  })

  it.each(['singleCharacter', 'multiCharacter'] as const)('Showcase copies EX and eidolon with the rest of the form during %s import', async (mode) => {
    const { CharacterConverter } = await import('lib/importer/characterConverter')
    const { handleCharacterModalOk, importShowcaseCharacters } = await import('lib/tabs/tabShowcase/showcaseTabController')
    const { useShowcaseTabStore } = await import('lib/tabs/tabShowcase/useShowcaseTabStore')
    upsertCharacterFromForm({ ...getDefaultForm({ id: Acheron.id }), characterEx: 1, characterEidolon: 6 })
    const converted = CharacterConverter.convert({ avatarId: Acheron.id, equipment: { tid: '23024', rank: 1, level: 80 } })
    useShowcaseTabStore.getState().setFetchResult([converted])
    expect(handleCharacterModalOk({ ...converted.form, lightConeSuperimposition: 2 })).toBe(true)
    importShowcaseCharacters(mode)
    expect(getCharacters()[0].form.characterEx).toBe(0)
    expect(getCharacters()[0].form.characterEidolon).toBe(0)
  })

  it('retains manual EX through later edits and uses the fetched form after refresh', async () => {
    const { CharacterConverter } = await import('lib/importer/characterConverter')
    const { handleCharacterModalOk, importShowcaseCharacters } = await import('lib/tabs/tabShowcase/showcaseTabController')
    const { useShowcaseTabStore } = await import('lib/tabs/tabShowcase/useShowcaseTabStore')
    const raw = { avatarId: Acheron.id, equipment: { tid: '23024' as LightConeId, rank: 1, level: 80 } }
    const converted = CharacterConverter.convert(raw)
    useShowcaseTabStore.getState().setFetchResult([converted])
    handleCharacterModalOk({ ...converted.form, characterEx: 1 })
    handleCharacterModalOk({ ...converted.form, characterEx: 1, lightConeSuperimposition: 2 })
    importShowcaseCharacters('multiCharacter')
    expect(getCharacters()[0].form.characterEx).toBe(1)

    useShowcaseTabStore.getState().setFetchResult([CharacterConverter.convert(raw)])
    importShowcaseCharacters('multiCharacter')
    expect(getCharacters()[0].form.characterEx).toBe(0)
  })

  it.each([undefined, 0, 1, 3])('loadSaveData initializes every saved EX field and preserves supplied flags (%s)', (characterEx) => {
    const characterId = Acheron.id
    const teammate = {
      characterId,
      characterEidolon: 0,
      characterEx,
      lightCone: '20000',
      lightConeSuperimposition: 1,
    }
    const saved = JSON.parse(JSON.stringify({
      relics: [],
      characters: [{
        id: characterId,
        equipped: {},
        form: { ...getDefaultForm({ id: characterId }), characterEx, teammate0: teammate },
        builds: [{ source: BuildSource.Character, name: 'EX', equipped: {}, ...teammate, team: [teammate, null, null] }],
      }],
      scoringMetadataOverrides: { [characterId]: { simulation: { teammates: [teammate, teammate, teammate] } } },
      savedSession: {
        global: {
          teamShowcaseSavedTeams: [{ id: 'ex-team', name: 'EX', characterIds: [characterId], benchmarkSnapshot: { members: [teammate] } }],
        },
      },
    })) as HsrOptimizerSaveFormat

    loadSaveData(saved, false, false)

    const expected = characterEx ?? 0
    const character = getCharacters()[0]
    expect(character.form.characterEx).toBe(expected)
    expect(character.form.teammate0.characterEx).toBe(expected)
    expect(character.builds![0].characterEx).toBe(expected)
    expect(character.builds![0].team[0]?.characterEx).toBe(expected)
    expect(getScoringMetadata(characterId).simulation?.teammates[0].characterEx).toBe(expected)
    expect(useGlobalStore.getState().savedSession.teamShowcaseSavedTeams[0].benchmarkSnapshot?.members[0].characterEx).toBe(expected)
  })
})

describe('mergeRelics', () => {
  // Remap loop must accumulate across parts, not spread from the original each time
  it('mergeRelics accumulates remap across multiple equipped parts', () => {
    const headOld = makeRelic({ id: RELIC_HEAD_OLD, part: Parts.Head, equippedBy: Kafka.id })
    const bodyOld = makeRelic({
      id: RELIC_BODY_OLD,
      part: Parts.Body,
      equippedBy: Kafka.id,
      set: Sets.MusketeerOfWildWheat,
      main: { stat: Stats.ATK_P, value: 43.2 },
    })

    const char = makeCharacter({
      equipped: { [Parts.Head]: RELIC_HEAD_OLD, [Parts.Body]: RELIC_BODY_OLD },
    })

    useRelicStore.getState().setRelics([headOld, bodyOld])
    useCharacterStore.getState().setCharacters([char])

    // Verified import with different IDs, no newCharacters so remap loop is sole updater
    const headNew = makeRelic({ id: RELIC_HEAD_NEW, part: Parts.Head, verified: true })
    const bodyNew = makeRelic({
      id: RELIC_BODY_NEW,
      part: Parts.Body,
      verified: true,
      set: Sets.MusketeerOfWildWheat,
      main: { stat: Stats.ATK_P, value: 43.2 },
    })

    mergeRelics([headNew, bodyNew], [])

    const kafka = getCharacters().find((c) => c.id === Kafka.id)!

    // Both parts should have remapped to the new IDs
    expect(kafka.equipped[Parts.Head]).toBe(RELIC_HEAD_NEW)
    expect(kafka.equipped[Parts.Body]).toBe(RELIC_BODY_NEW)
  })

  it('mergeRelics single-part remap preserves other equipment slots', () => {
    const headOld = makeRelic({ id: RELIC_HEAD_OLD, part: Parts.Head, equippedBy: Kafka.id })
    const feet = makeRelic({
      id: RELIC_FEET,
      part: Parts.Feet,
      equippedBy: Kafka.id,
      set: Sets.MusketeerOfWildWheat,
      main: { stat: Stats.SPD, value: 25.0 },
    })

    const char = makeCharacter({
      equipped: { [Parts.Head]: RELIC_HEAD_OLD, [Parts.Feet]: RELIC_FEET },
    })

    useRelicStore.getState().setRelics([headOld, feet])
    useCharacterStore.getState().setCharacters([char])

    // Only head gets a new ID via verified import, feet keeps same ID
    const headNew = makeRelic({ id: RELIC_HEAD_NEW, part: Parts.Head, verified: true })
    const feetSame = makeRelic({
      id: RELIC_FEET,
      part: Parts.Feet,
      set: Sets.MusketeerOfWildWheat,
      main: { stat: Stats.SPD, value: 25.0 },
    })

    mergeRelics([headNew, feetSame], [])

    const kafka = getCharacters().find((c) => c.id === Kafka.id)!
    expect(kafka.equipped[Parts.Head]).toBe(RELIC_HEAD_NEW)
    expect(kafka.equipped[Parts.Feet]).toBe(RELIC_FEET)
  })

  // Saved build remap must update 'equipped', not add a phantom 'build' key
  it('mergeRelics saved build remap uses equipped key not phantom build key', () => {
    const headOld = makeRelic({ id: RELIC_HEAD_OLD, part: Parts.Head, equippedBy: Kafka.id })

    const char = makeCharacter({
      equipped: { [Parts.Head]: RELIC_HEAD_OLD },
      builds: [{
        source: BuildSource.Character,
        name: 'Test Build',
        characterId: Kafka.id,
        characterEidolon: 0,
        characterEx: 0,
        lightCone: '21001' as LightConeId,
        lightConeSuperimposition: 1,
        equipped: { [Parts.Head]: RELIC_HEAD_OLD },
        team: [null, null, null],
      }],
    })

    useRelicStore.getState().setRelics([headOld])
    useCharacterStore.getState().setCharacters([char])

    // Verified import with new ID triggers remap of saved build
    const headNew = makeRelic({ id: RELIC_HEAD_NEW, part: Parts.Head, verified: true })
    mergeRelics([headNew], [])

    const kafka = getCharacters().find((c) => c.id === Kafka.id)!
    const build = kafka.builds![0]

    // Should have updated 'equipped', not added a phantom 'build' key
    expect(build.equipped[Parts.Head]).toBe(RELIC_HEAD_NEW)
    expect((build as any).build).toBeUndefined()
  })

  // mergeRelics must clone the character array, not mutate the live store reference
  it('mergeRelics clones character array instead of mutating live store reference', () => {
    const headOld = makeRelic({ id: RELIC_HEAD_OLD, part: Parts.Head, equippedBy: Kafka.id })

    const char = makeCharacter({
      equipped: { [Parts.Head]: RELIC_HEAD_OLD },
    })

    useRelicStore.getState().setRelics([headOld])
    useCharacterStore.getState().setCharacters([char])

    // Capture the live store array and its first element before merge
    const liveArrayBefore = getCharacters()
    const originalKafka = liveArrayBefore[0]

    // Verified import with different ID triggers remap, no newCharacters
    const headNew = makeRelic({ id: RELIC_HEAD_NEW, part: Parts.Head, verified: true })
    mergeRelics([headNew], [])

    // The original array element should NOT have been replaced in-place.
    // With the bug, liveArrayBefore[0] is replaced because mergeRelics mutates
    // the live store array directly via characters[idx] = newObj.
    expect(liveArrayBefore[0]).toBe(originalKafka)
  })
})

describe('loadSaveData', () => {
  // resetAll must clear scoring overrides even though the empty save format has no overrides field
  it('resetAll clears scoring overrides from store', () => {
    useScoringStore.getState().setScoringMetadataOverrides({
      [Kafka.id]: { stats: { [Stats.ATK_P]: 0.5 } } as ScoringMetadata,
    })

    resetAll()

    expect(useScoringStore.getState().scoringMetadataOverrides).toEqual({})
  })

  // Scoring overrides for characters not in game metadata should be filtered out
  it('loadSaveData filters scoring overrides for characters not in game metadata', () => {
    const saveData = emptySaveData({
      scoringMetadataOverrides: {
        [STALE_CHARACTER_ID]: { stats: { [Stats.ATK_P]: 1 } } as ScoringMetadata,
        [Kafka.id]: { stats: { [Stats.ATK_P]: 0.5 } } as ScoringMetadata,
      },
    })

    loadSaveData(saveData, false, false)

    const overrides = useScoringStore.getState().scoringMetadataOverrides
    // Stale character override should have been removed
    expect(overrides[STALE_CHARACTER_ID]).toBeUndefined()
    // Valid character override should remain
    expect(overrides[Kafka.id]).toBeDefined()
  })

  // menuState loading must create a new object, not mutate the store reference in-place
  it('loadSaveData creates new menuState object reference not in-place mutation', () => {
    const menuStateBefore = useOptimizerDisplayStore.getState().menuState
    const snapshotBefore = { ...menuStateBefore }

    const saveData = emptySaveData({
      optimizerMenuState: {
        [OptimizerMenuIds.characterOptions]: true,
        [OptimizerMenuIds.teammates]: false,
      },
    })

    loadSaveData(saveData, false, false)

    const menuStateAfter = useOptimizerDisplayStore.getState().menuState

    // A new object reference should have been created
    expect(menuStateAfter).not.toBe(menuStateBefore)
    // The original reference must be untouched — catches in-place mutation
    // even when the caller re-writes the store with a fresh object afterwards
    expect(menuStateBefore).toEqual(snapshotBefore)
  })

  it('loadSaveData merges settings with DefaultSettingOptions for missing keys', () => {
    const partialSettings = {
      RelicEquippingBehavior: 'Replace',
    } as UserSettings

    const saveData = emptySaveData({ settings: partialSettings })
    loadSaveData(saveData, false, false)

    const settings = useGlobalStore.getState().settings
    expect(settings.PermutationsSidebarBehavior).toBe(DefaultSettingOptions.PermutationsSidebarBehavior)
    expect(settings.RelicEquippingBehavior).toBe('Replace')
  })

  it('loadSaveData does not crash when characters field is missing', () => {
    const saveData = { relics: [] } as unknown as HsrOptimizerSaveFormat
    expect(() => loadSaveData(saveData, false, false)).not.toThrow()
  })

  it('loadSaveData does not crash when relics field is not an array', () => {
    const saveData = { characters: [], relics: 'bad' } as unknown as HsrOptimizerSaveFormat
    expect(() => loadSaveData(saveData, false, false)).not.toThrow()
  })

  it('loadSaveData restores scanner only-existing-characters setting', () => {
    const saveData = emptySaveData({
      scannerSettings: {
        ingest: true,
        ingestCharacters: true,
        ingestOnlyExistingCharacters: true,
        ingestWarpResources: false,
        websocketUrl: 'ws://custom:9999/ws',
        customUrl: true,
      },
    })

    loadSaveData(saveData, false, false)

    expect(useScannerState.getState().ingestOnlyExistingCharacters).toBe(true)
  })

  it('loadSaveData defaults scanner only-existing-characters setting to false for legacy saves', () => {
    useScannerState.setState({ ingestOnlyExistingCharacters: true })
    const saveData = emptySaveData({
      scannerSettings: {
        ingest: false,
        ingestCharacters: true,
        ingestWarpResources: false,
        websocketUrl: 'ws://custom:9999/ws',
        customUrl: true,
      },
    })

    loadSaveData(saveData, false, false)

    expect(useScannerState.getState().ingestOnlyExistingCharacters).toBe(false)
  })
})

describe('mergeRelics — cleanup loop stale reference', () => {
  it('cleans multiple invalid equipped slots on same character', () => {
    const deletedHead = 'deleted-head-id'
    const deletedBody = 'deleted-body-id'
    const validFeet = makeRelic({
      id: RELIC_FEET,
      part: Parts.Feet,
      equippedBy: Kafka.id,
      set: Sets.MusketeerOfWildWheat,
      main: { stat: Stats.SPD, value: 25 },
    })

    const char = makeCharacter({
      equipped: {
        [Parts.Head]: deletedHead,
        [Parts.Body]: deletedBody,
        [Parts.Feet]: RELIC_FEET,
      },
    })

    useRelicStore.getState().setRelics([validFeet])
    useCharacterStore.getState().setCharacters([char])

    mergeRelics([validFeet], [])

    const kafka = getCharacters().find((c) => c.id === Kafka.id)!
    expect(kafka.equipped[Parts.Head]).toBeUndefined()
    expect(kafka.equipped[Parts.Body]).toBeUndefined()
    expect(kafka.equipped[Parts.Feet]).toBe(RELIC_FEET)
  })
})

describe('mergeRelics — hash collision drops relics', () => {
  it('does not drop old relics with duplicate hashes', () => {
    // Two identical relics (same stats = same hash) with different IDs
    const relic1 = makeRelic({ id: RELIC_HEAD_OLD, ageIndex: 0 })
    const relic2 = makeRelic({ id: RELIC_HEAD_DUP, ageIndex: 1 })

    useRelicStore.getState().setRelics([relic1, relic2])
    useCharacterStore.getState().setCharacters([])

    // Import empty — all old relics should survive
    mergeRelics([], [])

    const relics = getRelics()
    const ids = relics.map((r) => r.id)
    expect(ids).toContain(RELIC_HEAD_OLD)
    expect(ids).toContain(RELIC_HEAD_DUP)
  })
})

describe('mergeRelics — ageIndex dropped during merge', () => {
  it('preserves new relic ageIndex when equippedBy is set', () => {
    const oldRelic = makeRelic({ id: RELIC_HEAD_OLD, ageIndex: 0, equippedBy: Kafka.id })
    const char = makeCharacter({ equipped: { [Parts.Head]: RELIC_HEAD_OLD } })

    useRelicStore.getState().setRelics([oldRelic])
    useCharacterStore.getState().setCharacters([char])

    // Import same relic with new ageIndex and equippedBy, with characters
    const newRelic = makeRelic({ id: RELIC_HEAD_OLD, ageIndex: 99, equippedBy: Kafka.id })
    mergeRelics([newRelic], [{ characterId: Kafka.id } as Form])

    const stored = getRelicById(RELIC_HEAD_OLD)!
    expect(stored.ageIndex).toBe(99)
  })
})

describe('mergeRelics — imported character ordering', () => {
  // Bronya 1101 (5★), FuXuan 1208 (5★), Herta 1013 (4★), Pela 1106 (4★)
  // Import order differs from expected output in each case, so a no-op sort fails
  function formsFor(ids: CharacterId[]) {
    return ids.map((characterId) => ({ characterId }) as Form)
  }

  const importForms = formsFor([Pela.id, Bronya.id, FuXuan.id, Herta.id])

  it('sorts a fresh import by rarity, then equipped relic count, then descending id', () => {
    useRelicStore.getState().setRelics([])
    useCharacterStore.getState().setCharacters([])

    // Herta has the only equipped relics, but 4★ still ranks below every 5★
    const hertaHead = makeRelic({ id: RELIC_HEAD_NEW, part: Parts.Head, equippedBy: Herta.id })
    const hertaBody = makeRelic({ id: RELIC_BODY_NEW, part: Parts.Body, equippedBy: Herta.id })

    mergeRelics([hertaHead, hertaBody], formsFor([Pela.id, Bronya.id, Herta.id, FuXuan.id]))

    expect(getCharacters().map((c) => c.id)).toEqual([
      FuXuan.id, // 5★, 0 equipped, id 1208
      Bronya.id, // 5★, 0 equipped, id 1101
      Herta.id, // 4★, 2 equipped
      Pela.id, // 4★, 0 equipped, loses to Herta on relic count despite the higher id
    ])
  })

  it('ranks outdated pre-rework ids below every standard rarity', () => {
    useRelicStore.getState().setRelics([])
    useCharacterStore.getState().setCharacters([])

    // 1212b1 is the current Jingliu, so the bare 1212 is superseded and sinks past the 4★
    mergeRelics([], formsFor([Pela.id, Jingliu.id, REWORKED_JINGLIU_ID]))

    expect(getCharacters().map((c) => c.id)).toEqual([REWORKED_JINGLIU_ID, Pela.id, Jingliu.id])
  })

  it('ranks Trailblazer variants last within their rarity and relic count group', () => {
    useRelicStore.getState().setRelics([])
    useCharacterStore.getState().setCharacters([])

    // 8006 is the highest id in the import, but the 8xxx series is demoted on the id tiebreak
    mergeRelics([], formsFor([Bronya.id, FuXuan.id, TrailblazerHarmonyStelle.id]))

    expect(getCharacters().map((c) => c.id)).toEqual([FuXuan.id, Bronya.id, TrailblazerHarmonyStelle.id])
  })

  it('preserves the order of characters already in the store', () => {
    useRelicStore.getState().setRelics([])
    // Pela ahead of Bronya is a manual ranking the import must not undo
    useCharacterStore.getState().setCharacters([
      makeCharacter({ id: Pela.id, form: { characterId: Pela.id } as Form }),
      makeCharacter({ id: Bronya.id, form: { characterId: Bronya.id } as Form }),
    ])

    mergeRelics([], importForms)

    expect(getCharacters().map((c) => c.id)).toEqual([FuXuan.id, Herta.id, Pela.id, Bronya.id])
  })

  it('appends the sorted import block when NewCharacterDefaultRank is Last', () => {
    useGlobalStore.setState({
      settings: { ...DefaultSettingOptions, NewCharacterDefaultRank: SettingOptions.NewCharacterDefaultRank.Last } as UserSettings,
    })
    useRelicStore.getState().setRelics([])
    useCharacterStore.getState().setCharacters([
      makeCharacter({ id: Pela.id, form: { characterId: Pela.id } as Form }),
    ])

    mergeRelics([], importForms)

    expect(getCharacters().map((c) => c.id)).toEqual([Pela.id, FuXuan.id, Bronya.id, Herta.id])
  })
})

describe('mergePartialRelics — match pool deduplication', () => {
  it('does not match same old relic to two new relics', () => {
    // One old relic at enhance 0
    const oldRelic = makeRelic({ id: RELIC_HEAD_OLD, enhance: 0 })
    useRelicStore.getState().setRelics([oldRelic])
    useCharacterStore.getState().setCharacters([])

    // Two new relics at enhance 3 — both could match the old one
    const new1 = makeRelic({ id: RELIC_HEAD_NEW, enhance: 3 })
    const new2 = makeRelic({ id: RELIC_BODY_NEW, enhance: 3 })

    mergePartialRelics([new1, new2], [])

    // One should match the old relic (updating it), the other should be added as new
    const relics = getRelics()
    expect(relics.length).toBe(2)
  })
})
