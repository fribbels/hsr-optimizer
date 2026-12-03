import type {
  ELEMENTAL_DMG_KEY,
  ElementName,
  FlatPercentStat,
  MainStats,
  Parts,
  PathName,
  SetKey,
  Sets,
  ShowcaseColorMode,
  StatsValues,
  SubStats,
} from 'lib/constants/constants'
import type { statConversion } from 'lib/importer/characterConverter'
import type { AKeyValue } from 'lib/optimization/engine/config/keys'
import type { TurnAbilityName } from 'lib/optimization/rotation/turnAbilityConfig'
import type { SortOptionProperties } from 'lib/optimization/sortOptions'
import type { PresetDefinition } from 'lib/scoring/presetEffects'
import type {
  SetsOrnaments,
  SetsRelics,
} from 'lib/sets/setConfigRegistry'
import type {
  CharacterId,
  ExFlags,
} from 'types/character'
import type { LightConeId } from 'types/lightCone'

export enum ScoringConfigType {
  DPS = 'dps',
  BUFFER = 'buffer',
  HEAL = 'heal',
  SHIELD = 'shield',
}

export type BreakpointThreshold = {
  stat: SubStats,
  threshold: number,
}

export type ScoringConfig = {
  configType: ScoringConfigType,
  simulation: SimulationMetadata,
}

export type ShowcasePreferences = {
  color?: string,
  colorMode?: ShowcaseColorMode,
  scoringType?: number,
}

export type ShowcaseTemporaryOptions = {
  spdBenchmark?: number,
}

export type ScoringMetadata = {
  /*      stat score      */ characterId?: CharacterId,
  /*      stat score      */ modified?: boolean,
  /*      stat score      */ parts: Record<Exclude<Parts, typeof Parts.Head | typeof Parts.Hands>, MainStats[]>,
  /* stat score/optimizer */ stats: Record<SubStats, number> & Partial<Record<'minWeightedRolls', number>>,
  /*      stat score      */ flatMainstatBoost?: FlatPercentStat,
  /*      optimizer       */ presets: PresetDefinition[],
  /*      optimizer       */ defaultDamageType?: number,
  /*      optimizer       */ sortOption: SortOptionProperties,
  /*      optimizer       */ hiddenColumns: SortOptionProperties[],
  /*      optimizer       */ addedColumns?: SortOptionProperties[],
  /* optimizer/dps score  */ traces?: { deactivated: string[] },
  /*      dps score       */ simulation?: SimulationMetadata,
  /*   support score     */ supportSimulation?: SimulationMetadata,
  /*     heal score      */ healSimulation?: SimulationMetadata,
  /*    shield score     */ shieldSimulation?: SimulationMetadata,
  /*    leaderboard     */ eidolonImage?: number, // 3 | 4 | 6
}

export type ScoringParts = Exclude<Parts, typeof Parts.Head | typeof Parts.Hands>
export type ScoringMetadataOverride = {
  stats?: Partial<Record<SubStats, number>>,
  parts?: Partial<Record<ScoringParts, MainStats[]>>,
  simulation?: Partial<SimulationMetadata>,
  supportSimulation?: Partial<SimulationMetadata>,
  healSimulation?: Partial<SimulationMetadata>,
  shieldSimulation?: Partial<SimulationMetadata>,
  traces?: { deactivated: string[] },
}

export type SimulationMetadata = {
  parts: {
    [part: string]: MainStats[],
  },
  /**
   * Must contain at least 5 non-SPD stats so the benchmark search space can fill all 24 substat
   * slots on a real 6-piece build. If the character only has 3-4 real damage stats, pad with a
   * flat filler (`Stats.ATK` / `Stats.HP` / `Stats.DEF`) — SPD is implicit and doesn't count.
   */
  substats: SubStats[],
  /**
   * Substat weights the leaderboard uses to pick which builds to score for this board.
   * Defaults to the character's `stats`. Set it when the board values different stats,
   * such as a heal board that ignores crit.
   *
   * Flat HP/ATK/DEF follow their percent weights and SPD always counts fully, so only
   * list the other stats. Affects which builds get scored, never their scores.
   */
  prefilterWeights?: Partial<Record<SubStats, number>>,
  leaderboardEnabled?: boolean,
  errRopeEidolon?: number,
  deprioritizeBuffs?: boolean,
  comboTurnAbilities: TurnAbilityName[],
  comboDot?: number,
  relicSets: SetsRelics[][],
  ornamentSets: SetsOrnaments[],
  teammates: {
    characterId: CharacterId,
    lightCone: LightConeId,
    characterEidolon: number,
    characterEx?: ExFlags,
    lightConeSuperimposition: number,
    teamRelicSet?: string,
    teamOrnamentSet?: string,
  }[],
  leaderboardTeams?: LeaderboardTeam[],
  softBreakpoints?: BreakpointThreshold[],
  hardBreakpoints?: BreakpointThreshold[],
  buffStat?: AKeyValue,
  combatStatsConfig?: Array<{
    add?: StatsValues,
    remove?: StatsValues | typeof ELEMENTAL_DMG_KEY,
  }>,
}

export type LeaderboardTeammate = {
  characterId: CharacterId,
  characterEx?: ExFlags,
  lightCones: LightConeId[],
  teamRelicSet?: string,
  teamOrnamentSet?: string,
}

export type LeaderboardTeammates = [LeaderboardTeammate, LeaderboardTeammate, LeaderboardTeammate]

export type LeaderboardTeam = {
  teammates: LeaderboardTeammates,
  // When set, replaces the character's deprioritizeBuffs setting for this team only.
  // Leave it unset to use the character's own setting.
  deprioritizeBuffs?: boolean,
}

export type ElementalResPenType =
  | 'PHYSICAL_RES_PEN'
  | 'FIRE_RES_PEN'
  | 'ICE_RES_PEN'
  | 'LIGHTNING_RES_PEN'
  | 'WIND_RES_PEN'
  | 'QUANTUM_RES_PEN'
  | 'IMAGINARY_RES_PEN'

export type ElementalDamageType =
  | 'Physical DMG Boost'
  | 'Fire DMG Boost'
  | 'Ice DMG Boost'
  | 'Lightning DMG Boost'
  | 'Wind DMG Boost'
  | 'Quantum DMG Boost'
  | 'Imaginary DMG Boost'

export type ImageCenter = {
  x: number,
  y: number,
  z: number,
}

export type ShowcaseDisplayDimensionsOverride = {
  charCenter?: ImageCenter,
  backgroundCenterOffset?: { x: number, y: number, z: number },
}

export type TraceNode = {
  id: string,
  stat: StatsValues,
  value: number,
  pre: string,
  children: TraceNode[],
}

export type DBMetadataCharacter = {
  id: CharacterId,
  name: string,
  rarity: number,
  path: PathName,
  element: ElementName,
  max_sp: number,
  stats: Record<string, number>,
  unreleased: boolean,
  traces: Record<string, number>,
  traceTree: TraceNode[],
  imageCenter: ImageCenter,
  spineCenter: ImageCenter,
  backgroundCenterOffset: { x: number, y: number, z: number },
  disableSpine: boolean,
  scoringMetadata: ScoringMetadata,
}

export type DBMetadataLightCone = {
  id: LightConeId,
  name: string,
  rarity: 5 | 4 | 3,
  path: PathName,
  stats: Record<string, number>,
  unreleased: boolean,
  superimpositions: Record<number, Record<string, number>>,
  imageOffset: { x: number, y: number, s: number },
}

export type DBMetadataSets = {
  id: SetKey,
  name: Sets,
}

type DBMetadataStatAffixes = {
  [key: string]: {
    id: string,
    affixes: {
      [key: number]: {
        affix_id: string,
        property: keyof typeof statConversion,
        base: number,
        step: number,
        step_num: number,
      },
    },
  },
}

export type DBMetadataRelics = {
  relicMainAffixes: DBMetadataStatAffixes,
  relicSubAffixes: DBMetadataStatAffixes,
  relicSets: Record<string, DBMetadataSets>,
}

export type DBMetadata = {
  characters: Record<CharacterId, DBMetadataCharacter>,
  lightCones: Record<LightConeId, DBMetadataLightCone>,
  relics: DBMetadataRelics,
}
