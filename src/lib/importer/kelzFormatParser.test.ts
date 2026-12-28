// @vitest-environment jsdom
import { March7th } from 'lib/conditionals/character/1000/March7th'
import { March7thImaginary } from 'lib/conditionals/character/1200/March7thImaginary'
import { TrailblazerHarmonyStelle } from 'lib/conditionals/character/8000/TrailblazerHarmony'
import { TrailblazerPreservationStelle } from 'lib/conditionals/character/8000/TrailblazerPreservation'
import {
  KelzScannerConfig,
  KelzScannerParser,
  ReliquaryArchiverConfig,
} from 'lib/importer/importConfig'
import {
  KelzFormatParser,
  type ScannerParserJson,
  type V4ParserRelic,
} from 'lib/importer/kelzFormatParser'
import {
  mergeRelics,
  upsertCharacterFromForm,
} from 'lib/services/persistenceService'
import { Metadata } from 'lib/state/metadataInitializer'
import {
  getCharacterById,
  useCharacterStore,
} from 'lib/stores/character/characterStore'
import { useRelicStore } from 'lib/stores/relic/relicStore'
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

// ---- Mocks ----

vi.mock('lib/interactions/message', () => ({
  Message: { warning: vi.fn(), error: vi.fn(), success: vi.fn() },
}))

vi.mock('i18next', () => ({
  default: {
    getFixedT: () => (key: string) => key,
  },
}))

// ---- Setup ----

Metadata.initialize()

// ---- Constants ----

const VALID_SET_ID = '101' // Passerby of Wandering Cloud
const UNKNOWN_SET_ID = '99999'
const UUID_UID = 'cd85c14c-a662-4413-a149-a379e6d538d3'

// ---- Helpers ----

function makeParserRelic(overrides: Partial<V4ParserRelic> = {}): V4ParserRelic {
  return {
    set_id: VALID_SET_ID,
    name: 'Test Relic',
    slot: 'Head',
    rarity: 5,
    level: 15,
    mainstat: 'HP',
    substats: [
      { key: 'ATK', value: 38.1 },
      { key: 'DEF', value: 38.1 },
      { key: 'HP_', value: 4.3 },
      { key: 'ATK_', value: 4.3 },
    ],
    location: '',
    lock: false,
    discard: false,
    _uid: UUID_UID,
    ...overrides,
  }
}

function makeParser() {
  return new KelzFormatParser(ReliquaryArchiverConfig)
}

// ---- Tests ----

describe('kelzFormatParser', () => {
  describe('unscanned paths', () => {
    const hunt = March7thImaginary.id
    const march = { id: March7th.id, name: 'March 7th', path: 'Preservation', level: 80, ascension: 6, eidolon: 6 }
    const cone = {
      id: March7thImaginary.defaultLightCone,
      name: 'Cruising in the Stellar Sea',
      location: hunt,
      level: 80,
      ascension: 6,
      superimposition: 5,
      lock: false,
      _uid: '1234',
    }

    function scan(overrides: Partial<ScannerParserJson> = {}) {
      return KelzScannerParser.parse({
        source: KelzScannerConfig.sourceString,
        build: KelzScannerConfig.latestBuildVersion,
        version: KelzScannerConfig.latestOutputVersion,
        metadata: { uid: 12345, trailblazer: 'Stelle' },
        gacha: { stellar_jade: 0, oneric_shards: 0 },
        materials: [],
        characters: [march],
        light_cones: [cone],
        relics: [makeParserRelic({ location: hunt })],
        ...overrides,
      })
    }

    beforeEach(() => {
      useCharacterStore.setState(useCharacterStore.getInitialState())
      useRelicStore.setState(useRelicStore.getInitialState())
    })

    it('equips the relic and light cone on a single missing March path', () => {
      const parsed = scan()
      expect(parsed.characters.map((c) => c.characterId)).toEqual([March7th.id, hunt])
      mergeRelics(parsed.relics, parsed.characters)
      const imported = getCharacterById(hunt)!
      expect(imported.equipped.Head).toBe(UUID_UID)
      expect(imported.form).toMatchObject({ characterEidolon: 6, lightCone: cone.id, lightConeSuperimposition: 5 })
    })

    it.each([0, 4])('keeps saved E%i and light cone when only a relic identifies the owner', (characterEidolon) => {
      upsertCharacterFromForm({ characterId: hunt, characterEidolon, lightCone: cone.id })
      const parsed = scan({ light_cones: [] })
      expect(parsed.characters[1]).toEqual({ characterId: hunt })
      mergeRelics(parsed.relics, parsed.characters)
      expect(getCharacterById(hunt)?.form).toMatchObject({ characterEidolon, lightCone: cone.id })
    })

    it('uses scanned eidolons on first import and when rescanning an inferred path', () => {
      const first = scan({ characters: [{ ...march, eidolon: 0 }] })
      mergeRelics(first.relics, first.characters)
      expect(getCharacterById(March7th.id)?.form.characterEidolon).toBe(0)
      expect(getCharacterById(hunt)?.form.characterEidolon).toBe(6)

      const rescan = scan({ characters: [{ ...march, id: hunt, path: 'The Hunt', eidolon: 2 }] })
      mergeRelics(rescan.relics, rescan.characters)
      expect(getCharacterById(hunt)?.form.characterEidolon).toBe(2)
    })

    it('clears the saved light cone when a scanned character has none equipped', () => {
      upsertCharacterFromForm({ characterId: hunt, lightCone: cone.id })
      const parsed = scan({ characters: [{ ...march, id: hunt, path: 'The Hunt' }], light_cones: [] })
      mergeRelics(parsed.relics, parsed.characters)
      expect(getCharacterById(hunt)!.form.lightCone).toBeUndefined()
    })

    it('recovers a Trailblazer path from a light cone alone', () => {
      const id = TrailblazerHarmonyStelle.id
      const parsed = scan({
        characters: [{ ...march, id: '8002', name: 'Trailblazer', path: 'Destruction' }],
        relics: [],
        light_cones: [{ ...cone, location: id, id: TrailblazerHarmonyStelle.defaultLightCone }],
      })
      expect(parsed.characters[1]).toMatchObject({ characterId: id, lightCone: TrailblazerHarmonyStelle.defaultLightCone })
    })

    it('equips relics on multiple missing Trailblazer paths in the same scan', () => {
      const preservation = TrailblazerPreservationStelle.id
      const harmony = TrailblazerHarmonyStelle.id
      const parsed = scan({
        characters: [{ ...march, id: '8002', name: 'Trailblazer', path: 'Destruction' }],
        light_cones: [],
        relics: [
          makeParserRelic({ location: preservation, _uid: '101' }),
          makeParserRelic({ location: harmony, _uid: '102' }),
        ],
      })
      mergeRelics(parsed.relics, parsed.characters)
      expect(getCharacterById(preservation)?.equipped.Head).toBe('101')
      expect(getCharacterById(harmony)?.equipped.Head).toBe('102')
      expect(getCharacterById(preservation)?.form.characterEidolon).toBe(6)
      expect(getCharacterById(harmony)?.form.characterEidolon).toBe(6)
    })

    it('keeps scanned rows and ignores unknown or unrelated locations and relic-only scans', () => {
      const parsed = scan({
        characters: [march, { ...march, id: hunt, path: 'The Hunt', eidolon: 2 }],
        light_cones: [cone, { ...cone, location: '8099' }, { ...cone, location: '1003' }, { ...cone, location: '' }],
      })
      expect(parsed.characters).toHaveLength(2)
      expect(parsed.characters[1].characterEidolon).toBe(2)
      expect(scan({ characters: [] }).characters).toEqual([])
    })
  })

  describe('ageIndex from UUID', () => {
    it('parseRelic derives ageIndex from parseInt(_uid)', () => {
      const parser = makeParser()
      const relic = parser.parseRelic(makeParserRelic({ _uid: UUID_UID }), {})

      expect(relic).not.toBeNull()
      // UUID strings produce NaN from parseInt — that's expected
      expect(relic!.ageIndex).toBeNaN()
    })
  })

  describe('parser robustness', () => {
    it('parseRelic returns null for unknown set_id instead of crashing', () => {
      const parser = makeParser()

      expect(() => parser.parseRelic(makeParserRelic({ set_id: UNKNOWN_SET_ID }), {})).not.toThrow()
      const result = parser.parseRelic(makeParserRelic({ set_id: UNKNOWN_SET_ID }), {})
      expect(result).toBeNull()
    })

    it('parse skips bad relics without killing entire import', () => {
      const parser = makeParser()
      const goodRelic = makeParserRelic({ _uid: 'good-relic-uid' })
      const badRelic = makeParserRelic({ _uid: 'bad-relic-uid', set_id: UNKNOWN_SET_ID })

      const json = {
        source: ReliquaryArchiverConfig.sourceString,
        build: ReliquaryArchiverConfig.latestBuildVersion,
        version: ReliquaryArchiverConfig.latestOutputVersion,
        metadata: { uid: 12345, trailblazer: 'Stelle' as const },
        gacha: { stellar_jade: 0, oneric_shards: 0 },
        materials: [],
        characters: [],
        light_cones: [],
        relics: [goodRelic, badRelic],
      }

      const result = parser.parse(json)

      // The good relic should survive, the bad one should be skipped
      expect(result.relics).toHaveLength(1)
      expect(result.relics[0].id).toBe('good-relic-uid')
    })
  })
})
