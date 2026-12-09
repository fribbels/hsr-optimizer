import { hasExEidolon } from 'lib/conditionals/exEidolons'
import { Assets } from 'lib/rendering/assets'
import {
  openLeaderboardEntry,
  requestLeaderboardBuildReveal,
  selectLeaderboardEntry,
} from 'lib/tabs/tabLeaderboard/leaderboardTabController'
import type { LeaderboardEntry } from 'lib/tabs/tabLeaderboard/leaderboardTabTypes'
import { LeaderboardTeamDisplay } from 'lib/tabs/tabLeaderboard/LeaderboardTeamDisplay'
import classes from 'lib/tabs/tabLeaderboard/RankListPanel.module.css'
import { useLeaderboardTabStore } from 'lib/tabs/tabLeaderboard/useLeaderboardTabStore'
import { OVERLAY_SCROLLBAR_OPTIONS } from 'lib/ui/selectors/selectConstants'
import {
  characterNameKey,
  percentageToLocaleString,
} from 'lib/utils/i18nUtils'
import { truncate10ths } from 'lib/utils/mathUtils'
import {
  OverlayScrollbarsComponent,
  type OverlayScrollbarsComponentRef,
} from 'overlayscrollbars-react'
import {
  memo,
  useCallback,
  useEffect,
  useRef,
} from 'react'
import { useTranslation } from 'react-i18next'
import { ExEidolon } from 'types/character'
import type { LightConeId } from 'types/lightCone'

const MEDAL_COLORS: Record<number, string> = {
  1: '#e0b420',
  2: '#b8b8b8',
  3: '#c08848',
}

const PODIUM_BACKGROUNDS: Record<number, string> = {
  1: 'rgba(224, 180, 32, 0.22)',
  2: 'rgba(184, 184, 184, 0.18)',
  3: 'rgba(192, 136, 72, 0.16)',
}

function rowColorBackground(rank: number): string | undefined {
  return PODIUM_BACKGROUNDS[rank]
}

const EIDOLON_COLORS: Record<number, string> = { 0: '#69f0ae', 1: '#81d4fa', 2: '#d4b0e0', 6: '#f2d49b' }
const EIDOLON_BORDER_ALPHA = '26'
const EIDOLON_FILL_ALPHA = '15'
const EX1_LABEL = 'EX1'

function rankRowId(buildId: string) {
  return `leaderboard-rank-${buildId}`
}

// The keys a listbox owns. Space and Enter open the selected rank's build, and the rest move the selection.
const KEY_STEPS: Partial<Record<string, (index: number, lastIndex: number, pageSize: number) => number>> = {
  ArrowUp: (index) => index - 1,
  ArrowDown: (index) => index + 1,
  PageUp: (index, _, pageSize) => index - pageSize,
  PageDown: (index, _, pageSize) => index + pageSize,
  Home: () => 0,
  End: (_, lastIndex) => lastIndex,
}
const OPEN_KEYS = new Set(['Enter', ' '])

// Selection changes only re-render the two affected rows
const RankListEntry = memo(function RankListEntry({ entry, isSelected }: {
  entry: LeaderboardEntry,
  isSelected: boolean,
}) {
  const { t } = useTranslation('leaderboardTab', { keyPrefix: 'RankList' })
  const { t: tCommon } = useTranslation('common')
  const { t: tGame } = useTranslation('gameData')
  const medalColor = MEDAL_COLORS[entry.rank]
  const rowBackground = rowColorBackground(entry.rank)
  const rowColorKeep = isSelected && medalColor ? ` ${classes.rowColorKeep}` : ''
  const score = percentageToLocaleString(truncate10ths(entry.score * 100), 1)
  const eidolon = entry.characterEidolon
  // Minified builds store the light cone id as a number.
  const lcId = entry.minifiedCharacter.q?.t ? String(entry.minifiedCharacter.q.t) as LightConeId : null
  const lcName = lcId ? tGame(($) => $.Lightcones[lcId].Name) : null
  const lcSuperimpose = entry.minifiedCharacter.q?.r ?? 1
  const colorKey = eidolon >= 6 ? 6 : eidolon >= 2 ? 2 : eidolon
  const ringColor = EIDOLON_COLORS[colorKey] ?? EIDOLON_COLORS[0]
  const borderColor = ringColor + EIDOLON_BORDER_ALPHA
  const fillColor = ringColor + EIDOLON_FILL_ALPHA
  const hasEx1 = hasExEidolon(entry.characterEx, ExEidolon.EX1)
  const baseLabel = `${tCommon(($) => $.EidolonNShort, { eidolon })} ${tCommon(($) => $.SuperimpositionNShort, { superimposition: lcSuperimpose })}`
  const exLabel = `${baseLabel} ${EX1_LABEL}`
  const build = hasEx1 ? exLabel : baseLabel
  const team = entry.team.map(({ characterId }) => tGame(($) => $.Characters[characterId][characterNameKey(characterId)])).join(', ')
  const label = lcName
    ? t(($) => $.Option, { rank: entry.rank, score, build, lightCone: lcName, team })
    : t(($) => $.OptionWithoutLightCone, { rank: entry.rank, score, build, team })

  return (
    <div
      id={rankRowId(entry.buildId)}
      role='option'
      aria-selected={isSelected}
      aria-label={label}
      className={`${classes.tableRow} ${isSelected ? classes.tableRowSelected : ''}${rowColorKeep}`}
      onClick={() => openLeaderboardEntry(entry.buildId)}
      style={{ '--eidolon-ring': ringColor, '--eidolon-border': borderColor, '--eidolon-fill': fillColor, 'background': rowBackground } as React.CSSProperties}
    >
      <span className={classes.colRank}>
        {medalColor
          ? <span className={classes.rankBadge} style={{ background: medalColor, color: '#000' }}>{entry.rank}</span>
          : <span className={classes.rankNumber}>{entry.rank}</span>}
      </span>

      <span className={classes.colScore}>
        <span className={classes.scoreValue}>{score}</span>
      </span>

      <span className={classes.colEidolon}>
        <span className={classes.eidolonTag}>{build}</span>
        {/* Invisible EX1 pill reserves the widest tag width outside the visible pill so columns line up across rows */}
        {!hasEx1 && <span className={`${classes.eidolonTag} ${classes.eidolonSizer}`} aria-hidden>{exLabel}</span>}
      </span>

      <span className={classes.colLightCone}>
        {lcId && <img className={classes.lcIcon} src={Assets.getLightConeIconById(lcId)} alt={lcName ?? ''} />}
      </span>

      <span className={classes.colTeam}>
        <LeaderboardTeamDisplay teammates={entry.team} />
      </span>
    </div>
  )
})

// Selects a rank and brings its row into view. block: 'nearest' scrolls the page too when the list runs past the window.
function selectAndShow(buildId: string) {
  selectLeaderboardEntry(buildId)
  document.getElementById(rankRowId(buildId))?.scrollIntoView({ block: 'nearest' })
}

/** The ranks of the selected board as a listbox: focus stays on the list and arrow keys move the selection. */
export function RankListPanel() {
  const { t } = useTranslation('leaderboardTab')
  const { t: tGame } = useTranslation('gameData')
  const entries = useLeaderboardTabStore((s) => s.visibleEntries)
  const selectedBuildId = useLeaderboardTabStore((s) => s.selectedBuildId)
  const selectedCharacterId = useLeaderboardTabStore((s) => s.selectedCharacterId)
  const activeConfigType = useLeaderboardTabStore((s) => s.activeConfigType)
  const scrollToBuildId = useLeaderboardTabStore((s) => s.scrollToBuildId)
  const containerRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<OverlayScrollbarsComponentRef>(null)

  // A new board starts at the top. Declared before the deep-link effect below, which may then scroll to a build.
  useEffect(() => {
    scrollRef.current?.osInstance()?.elements().viewport.scrollTo({ top: 0 })
  }, [selectedCharacterId])

  useEffect(() => {
    if (!scrollToBuildId) return
    const viewport = scrollRef.current?.osInstance()?.elements().viewport
    const row = document.getElementById(rankRowId(scrollToBuildId))
    if (viewport && row) {
      viewport.scrollTo({ top: row.offsetTop - viewport.clientHeight * 0.20 })
    }
    useLeaderboardTabStore.setState({ scrollToBuildId: null })
  }, [scrollToBuildId, entries])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (OPEN_KEYS.has(e.key)) {
      e.preventDefault()
      requestLeaderboardBuildReveal()
      return
    }
    const step = KEY_STEPS[e.key]
    if (!step) return
    e.preventDefault()

    const state = useLeaderboardTabStore.getState()
    const list = state.visibleEntries
    if (list.length === 0) return

    const currentIdx = list.findIndex((entry) => entry.buildId === state.selectedBuildId)
    const viewport = scrollRef.current?.osInstance()?.elements().viewport
    const rowHeight = document.getElementById(rankRowId(list[0].buildId))?.offsetHeight
    const pageSize = viewport && rowHeight ? Math.max(1, Math.floor(viewport.clientHeight / rowHeight)) : 1
    const nextIdx = Math.min(Math.max(step(currentIdx, list.length - 1, pageSize), 0), list.length - 1)
    if (nextIdx !== currentIdx) selectAndShow(list[nextIdx].buildId)
  }, [])

  // Keyboard focus arriving from Tab shows the selected row, which may have been scrolled out of the list.
  const handleFocus = useCallback((e: React.FocusEvent<HTMLDivElement>) => {
    const buildId = useLeaderboardTabStore.getState().selectedBuildId
    if (e.target === e.currentTarget && buildId && e.currentTarget.matches(':focus-visible')) {
      document.getElementById(rankRowId(buildId))?.scrollIntoView({ block: 'nearest' })
    }
  }, [])

  // Any click inside the list, including its scrollbar, gives the list keyboard focus.
  const focusList = useCallback(() => containerRef.current?.focus({ preventScroll: true }), [])

  if (entries.length === 0) {
    return <div className={classes.container} />
  }

  const listLabel = selectedCharacterId && activeConfigType
    ? t(($) => $.RankList.Label, {
      character: tGame(($) => $.Characters[selectedCharacterId][characterNameKey(selectedCharacterId)]),
      role: t(($) => $.ConfigTypes[activeConfigType]),
    })
    : t(($) => $.Header.Title)

  return (
    <div
      className={classes.container}
      ref={containerRef}
      role='listbox'
      aria-label={listLabel}
      aria-activedescendant={selectedBuildId ? rankRowId(selectedBuildId) : undefined}
      onKeyDown={handleKeyDown}
      onFocus={handleFocus}
      onClick={focusList}
      tabIndex={0}
    >
      {/* Initialized synchronously (no defer), so the deep-link effect above finds the viewport on the first commit. */}
      <OverlayScrollbarsComponent ref={scrollRef} className={classes.list} options={OVERLAY_SCROLLBAR_OPTIONS}>
        {entries.map((entry) => (
          <RankListEntry
            key={entry.buildId}
            entry={entry}
            isSelected={entry.buildId === selectedBuildId}
          />
        ))}
      </OverlayScrollbarsComponent>
    </div>
  )
}
