import {
  configTypeToPublic,
  isLeaderboardConfigType,
  LEADERBOARD_CONFIG_TYPES,
  type LeaderboardConfigType,
} from 'leaderboard/shared/configTypeMapping'
import {
  EIDOLON_GROUPS,
  LEADERBOARD_FILTER_ALL,
  type LeaderboardEidolonFilter,
} from 'leaderboard/shared/eidolonConfig'
import { expandCharacter } from 'leaderboard/shared/profileCompression'
import { resolvePublicTopN } from 'leaderboard/shared/publicBoardLimits'
import type {
  PublicCharacterData,
  PublicTeamMeta,
} from 'leaderboard/shared/types'
import type { PreviewRelics } from 'lib/characterPreview/characterPreviewController'
import type { InjectedScoreData } from 'lib/characterPreview/characterPreviewTypes'
import { CharacterConverter } from 'lib/importer/characterConverter'
import { getGameMetadata } from 'lib/state/gameMetadata'
import { useGlobalStore } from 'lib/stores/app/appStore'
import { AppPages } from 'lib/tabs/navigation/constants'
import { parseHash } from 'lib/tabs/navigation/parseHash'
import {
  clearHashParams,
  setHashParams,
} from 'lib/tabs/navigation/utils'
import { deriveVisibleEntries } from 'lib/tabs/tabLeaderboard/deriveVisibleEntries'
import {
  getCharacterLeaderboardConfigTypes,
  getLeaderboardCharacters,
} from 'lib/tabs/tabLeaderboard/leaderboardCharacterHelpers'
import {
  type BuildIndexEntry,
  getBuildIndex,
  getLeaderboardCharacterIds,
  getLeaderboardTopScores,
  loadCharacterData,
  loadLeaderboardData,
  loadLeaderboardTimeline,
} from 'lib/tabs/tabLeaderboard/leaderboardDataLoader'
import { LeaderboardExFilter } from 'lib/tabs/tabLeaderboard/leaderboardTabTypes'
import { useLeaderboardTabStore } from 'lib/tabs/tabLeaderboard/useLeaderboardTabStore'
import type { ShowcaseTabCharacter } from 'lib/tabs/tabShowcase/showcaseTabTypes'
import type { CharacterId } from 'types/character'

const CONFIG_DISPLAY_ORDER = LEADERBOARD_CONFIG_TYPES
const BUILD_HASH_PARAM = 'b'

type LeaderboardBuildFallback = { characterId: CharacterId, configType: LeaderboardConfigType }

const CLEARED_DETAIL_STATE = {
  characterData: null,
  visibleEntries: [],
  availableTeams: [],
  activeConfigType: null,
  activeTeamId: LEADERBOARD_FILTER_ALL,
  filterCharacterEidolon: LEADERBOARD_FILTER_ALL as LeaderboardEidolonFilter,
  filterCharacterEx: LeaderboardExFilter.All,
  selectedBuildId: null,
  selectedEntry: null,
  expandedCharacter: null,
  expandedPreviewRelics: null,
  leaderboardScoreData: null,
}

function extractPickerState(data: PublicCharacterData, configType: LeaderboardConfigType) {
  const configData = data.configs[configType]
  if (!configData) return { availableTeams: [] as PublicTeamMeta[] }

  const availableTeams = configData.teams
  return { availableTeams }
}

function recomputeDerivedState() {
  const state = useLeaderboardTabStore.getState()
  const { visibleEntries, selectedBuildId } = state

  const selectedEntry = selectedBuildId
    ? visibleEntries.find((e) => e.buildId === selectedBuildId) ?? null
    : null

  let expandedCharacter: ShowcaseTabCharacter | null = null
  let expandedPreviewRelics: PreviewRelics | null = null
  let leaderboardScoreData: InjectedScoreData | null = null

  if (selectedEntry) {
    const unconverted = expandCharacter(selectedEntry.minifiedCharacter)
    const converted = CharacterConverter.convert(unconverted)
    expandedCharacter = { ...converted, form: { ...converted.form, characterEx: selectedEntry.characterEx } }
    expandedPreviewRelics = converted.equipped as PreviewRelics

    leaderboardScoreData = {
      percent: selectedEntry.score,
      baselineSimScore: selectedEntry.baselineSimScore,
      benchmarkSimScore: selectedEntry.benchmarkSimScore,
      maximumSimScore: selectedEntry.maximumSimScore,
    }
  }

  useLeaderboardTabStore.setState({
    selectedEntry,
    expandedCharacter,
    expandedPreviewRelics,
    leaderboardScoreData,
  })
}

function deriveAndUpdateEntries() {
  const state = useLeaderboardTabStore.getState()
  const visible = deriveVisibleEntries({
    characterData: state.characterData,
    activeConfigType: state.activeConfigType,
    activeTeamId: state.activeTeamId,
    filterCharacterEidolon: state.filterCharacterEidolon,
    filterCharacterEx: state.filterCharacterEx,
    topNPublic: state.topNPublic,
  })

  const currentBuildId = state.selectedBuildId
  const stillVisible = currentBuildId && visible.some((e) => e.buildId === currentBuildId)

  useLeaderboardTabStore.setState({
    visibleEntries: visible,
    selectedBuildId: stillVisible ? currentBuildId : (visible[0]?.buildId ?? null),
  })

  recomputeDerivedState()
}

function updateLeaderboardUrl() {
  if (useGlobalStore.getState().activeKey !== AppPages.LEADERBOARD) return

  const state = useLeaderboardTabStore.getState()
  const entry = state.selectedEntry

  if (entry) {
    setHashParams([[BUILD_HASH_PARAM, entry.buildId]])
  } else {
    clearHashParams()
  }
}

export function expandCharacterList() {
  useLeaderboardTabStore.setState({ characterListExpanded: true })
  clearHashParams()
}

function resolveActiveConfigType(
  configTypes: LeaderboardConfigType[],
  requestedConfigType: string | undefined,
): LeaderboardConfigType | null {
  if (requestedConfigType && isLeaderboardConfigType(requestedConfigType) && configTypes.includes(requestedConfigType)) {
    return requestedConfigType
  }
  return CONFIG_DISPLAY_ORDER.find((c) => configTypes.includes(c)) ?? configTypes[0] ?? null
}

function resolveActiveTeamId(
  availableTeams: PublicTeamMeta[],
  requestedTeamId: string | undefined,
): string {
  if (!requestedTeamId) return LEADERBOARD_FILTER_ALL
  const teamIds = availableTeams.map((t) => t.teamId)
  if (requestedTeamId === LEADERBOARD_FILTER_ALL || teamIds.includes(requestedTeamId)) {
    return requestedTeamId
  }
  return LEADERBOARD_FILTER_ALL
}

export function selectLeaderboardCharacter(
  characterId: CharacterId,
  requested?: { configType?: string, teamId?: string, buildId?: string },
) {
  const data = loadCharacterData(characterId)

  if (!data) {
    useLeaderboardTabStore.setState({
      characterListExpanded: false,
      selectedCharacterId: characterId,
      ...CLEARED_DETAIL_STATE,
    })
    updateLeaderboardUrl()
    return
  }

  const validConfigs = new Set(getCharacterLeaderboardConfigTypes(characterId).map(configTypeToPublic))
  const configTypes = Object.keys(data.configs).filter(isLeaderboardConfigType).filter((ct) => validConfigs.has(ct))
  const activeConfigType = resolveActiveConfigType(configTypes, requested?.configType)

  if (!activeConfigType) {
    useLeaderboardTabStore.setState({
      characterListExpanded: false,
      selectedCharacterId: characterId,
      ...CLEARED_DETAIL_STATE,
      characterData: data,
    })
    updateLeaderboardUrl()
    return
  }

  const { availableTeams } = extractPickerState(data, activeConfigType)
  const activeTeamId = resolveActiveTeamId(availableTeams, requested?.teamId)

  useLeaderboardTabStore.setState({
    characterListExpanded: false,
    selectedCharacterId: characterId,
    characterData: data,
    availableTeams,
    activeConfigType,
    activeTeamId,
    filterCharacterEidolon: LEADERBOARD_FILTER_ALL,
    filterCharacterEx: LeaderboardExFilter.All,
  })

  deriveAndUpdateEntries()

  if (requested?.buildId) {
    const visible = useLeaderboardTabStore.getState().visibleEntries
    if (visible.some((e) => e.buildId === requested.buildId)) {
      useLeaderboardTabStore.setState({ selectedBuildId: requested.buildId, scrollToBuildId: requested.buildId })
      recomputeDerivedState()
    }
  }

  updateLeaderboardUrl()
}

// Ranks surfaced outside a board (timeline feed, shared links) are all-teams ranks, so land on
// the all-teams board to match. Builds below its cutoff only exist on their own team board.
function resolveBoardTeamId(buildId: string, match: BuildIndexEntry): string {
  const characterData = loadCharacterData(match.characterId)
  if (!characterData || !isLeaderboardConfigType(match.configType)) return match.teamId

  const visibleAllTeams = deriveVisibleEntries({
    characterData,
    activeConfigType: match.configType,
    activeTeamId: LEADERBOARD_FILTER_ALL,
    filterCharacterEidolon: LEADERBOARD_FILTER_ALL,
    filterCharacterEx: LeaderboardExFilter.All,
    topNPublic: useLeaderboardTabStore.getState().topNPublic,
  })

  return visibleAllTeams.some((entry) => entry.buildId === buildId)
    ? LEADERBOARD_FILTER_ALL
    : match.teamId
}

export function selectLeaderboardBuild(
  buildId: string,
  fallback?: LeaderboardBuildFallback,
) {
  const match = getBuildIndex()?.get(buildId)

  if (!match) {
    if (fallback) selectLeaderboardCharacter(fallback.characterId, { configType: fallback.configType })
    return
  }

  selectLeaderboardCharacter(match.characterId, {
    configType: match.configType,
    teamId: resolveBoardTeamId(buildId, match),
    buildId,
  })
}

export function selectLeaderboardEntry(buildId: string) {
  if (buildId === useLeaderboardTabStore.getState().selectedBuildId) return

  useLeaderboardTabStore.setState({ selectedBuildId: buildId })
  recomputeDerivedState()
  updateLeaderboardUrl()
}

// Explicit opens (a rank, a Your Aeons pennant, an activity row or a shared link) ask to see the build. Arrow keys,
// filters and character picks only change the selection.
export function requestLeaderboardBuildReveal() {
  if (useLeaderboardTabStore.getState().selectedEntry) useLeaderboardTabStore.setState({ pendingBuildReveal: true })
}

export function openLeaderboardEntry(buildId: string) {
  selectLeaderboardEntry(buildId)
  requestLeaderboardBuildReveal()
}

export function openLeaderboardBuild(buildId: string, fallback?: LeaderboardBuildFallback) {
  selectLeaderboardBuild(buildId, fallback)
  requestLeaderboardBuildReveal()
}

// Opens a build on its own board (its team or all teams), not the board the build index would pick.
export function openLeaderboardBoardBuild(
  characterId: CharacterId,
  board: { configType: LeaderboardConfigType, teamId: string, buildId: string },
) {
  selectLeaderboardCharacter(characterId, board)
  requestLeaderboardBuildReveal()
}

function isValidEidolonFilter(value: string): value is LeaderboardEidolonFilter {
  return value === LEADERBOARD_FILTER_ALL || (EIDOLON_GROUPS as string[]).includes(value)
}

export function setLeaderboardFilters(filters: { teamId?: string, characterEidolon?: string, characterEx?: LeaderboardExFilter }) {
  const state = useLeaderboardTabStore.getState()

  if (filters.characterEx !== undefined && filters.characterEx !== state.filterCharacterEx) {
    useLeaderboardTabStore.setState({ filterCharacterEx: filters.characterEx })
  }

  if (filters.teamId !== undefined && filters.teamId !== state.activeTeamId) {
    useLeaderboardTabStore.setState({ activeTeamId: filters.teamId })
  }

  if (
    filters.characterEidolon !== undefined
    && filters.characterEidolon !== state.filterCharacterEidolon
    && isValidEidolonFilter(filters.characterEidolon)
  ) {
    useLeaderboardTabStore.setState({ filterCharacterEidolon: filters.characterEidolon })
  }

  deriveAndUpdateEntries()
  updateLeaderboardUrl()
}

export async function initializeLeaderboardTab() {
  const [output, timelineEvents] = await Promise.all([
    loadLeaderboardData(),
    loadLeaderboardTimeline(),
  ])

  const metadata = getGameMetadata()
  const liveIds = getLeaderboardCharacterIds(output).filter((id) => metadata.characters[id]?.rarity === 5)
  const fallbackIds = getLeaderboardCharacters()
  const merged = [...new Set([...liveIds, ...fallbackIds])]

  const result = await getLeaderboardTopScores()
  const topScores = result.bestScores
  const totalEntries = result.totalEntries

  const sorted = [...merged].sort((a, b) => (topScores[b] ?? 0) - (topScores[a] ?? 0))

  useLeaderboardTabStore.setState({
    loading: false,
    topNPublic: resolvePublicTopN(output),
    availableCharacters: merged,
    sortedCharacters: sorted,
    topScores,
    totalEntries,
    timelineEvents,
  })

  const buildIdParam = parseHash().params.get(BUILD_HASH_PARAM)

  if (buildIdParam) {
    openLeaderboardBuild(buildIdParam)
  }
}
