import { hasExEidolon } from 'lib/conditionals/exEidolons'
import { Assets } from 'lib/rendering/assets'
import { selectLeaderboardEntry } from 'lib/tabs/tabLeaderboard/leaderboardTabController'
import type { LeaderboardEntry } from 'lib/tabs/tabLeaderboard/leaderboardTabTypes'
import { LeaderboardTeamDisplay } from 'lib/tabs/tabLeaderboard/LeaderboardTeamDisplay'
import classes from 'lib/tabs/tabLeaderboard/RankListPanel.module.css'
import { useOpenTrialBuild } from 'lib/tabs/tabLeaderboard/trials/leaderboardTrials'
import { useLeaderboardTabStore } from 'lib/tabs/tabLeaderboard/useLeaderboardTabStore'
import { OVERLAY_SCROLLBAR_OPTIONS } from 'lib/ui/selectors/selectConstants'
import { percentageToLocaleString } from 'lib/utils/i18nUtils'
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

// Selection changes only re-render the two affected rows
const RankListEntry = memo(function RankListEntry({ entry, isSelected, onActivate }: {
  entry: LeaderboardEntry,
  isSelected: boolean,
  onActivate: (buildId: string) => void,
}) {
  const { t: tCommon } = useTranslation('common')
  const { t: tGame } = useTranslation('gameData')
  const medalColor = MEDAL_COLORS[entry.rank]
  const rowBackground = rowColorBackground(entry.rank)
  const rowColorKeep = isSelected && medalColor ? ` ${classes.rowColorKeep}` : ''
  const scorePercent = entry.score * 100
  const eidolon = entry.characterEidolon
  const lcId = entry.minifiedCharacter.q?.t ? String(entry.minifiedCharacter.q.t) as LightConeId : null
  const lcSuperimpose = entry.minifiedCharacter.q?.r ?? 1
  const colorKey = eidolon >= 6 ? 6 : eidolon >= 2 ? 2 : eidolon
  const ringColor = EIDOLON_COLORS[colorKey] ?? EIDOLON_COLORS[0]
  const borderColor = ringColor + EIDOLON_BORDER_ALPHA
  const fillColor = ringColor + EIDOLON_FILL_ALPHA
  const hasEx1 = hasExEidolon(entry.characterEx, ExEidolon.EX1)
  const baseLabel = `${tCommon(($) => $.EidolonNShort, { eidolon })} ${tCommon(($) => $.SuperimpositionNShort, { superimposition: lcSuperimpose })}`
  const exLabel = `${baseLabel} ${EX1_LABEL}`

  return (
    <div
      id={`leaderboard-rank-${entry.buildId}`}
      role='option'
      aria-selected={isSelected}
      className={`${classes.tableRow} ${isSelected ? classes.tableRowSelected : ''}${rowColorKeep}`}
      onClick={() => onActivate(entry.buildId)}
      style={{ '--eidolon-ring': ringColor, '--eidolon-border': borderColor, '--eidolon-fill': fillColor, 'background': rowBackground } as React.CSSProperties}
    >
      <span className={classes.colRank}>
        {medalColor
          ? <span className={classes.rankBadge} style={{ background: medalColor, color: '#000' }}>{entry.rank}</span>
          : <span className={classes.rankNumber}>{entry.rank}</span>}
      </span>

      <span className={classes.colScore}>
        <span className={classes.scoreValue}>{percentageToLocaleString(truncate10ths(scorePercent), 1)}</span>
      </span>

      <span className={classes.colEidolon}>
        <span className={classes.eidolonTag}>{hasEx1 ? exLabel : baseLabel}</span>
        {/* Invisible EX1 pill reserves the widest tag width outside the visible pill so columns line up across rows */}
        {!hasEx1 && <span className={`${classes.eidolonTag} ${classes.eidolonSizer}`} aria-hidden>{exLabel}</span>}
      </span>

      <span className={classes.colLightCone}>
        {lcId && <img className={classes.lcIcon} src={Assets.getLightConeIconById(lcId)} alt={tGame(($) => $.Lightcones[lcId].Name)} />}
      </span>

      <span className={classes.colTeam}>
        <LeaderboardTeamDisplay teammates={entry.team} />
      </span>
    </div>
  )
})

export function RankListPanel() {
  const { t } = useTranslation('leaderboardTab')
  const openTrialBuild = useOpenTrialBuild()
  const entries = useLeaderboardTabStore((s) => s.visibleEntries)
  const selectedBuildId = useLeaderboardTabStore((s) => s.selectedBuildId)
  const selectedCharacterId = useLeaderboardTabStore((s) => s.selectedCharacterId)
  const scrollToBuildId = useLeaderboardTabStore((s) => s.scrollToBuildId)
  const containerRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<OverlayScrollbarsComponentRef>(null)

  const activateEntry = useCallback((buildId: string) => {
    containerRef.current?.focus({ preventScroll: true })
    selectLeaderboardEntry(buildId)
    openTrialBuild()
  }, [openTrialBuild])

  useEffect(() => {
    const viewport = scrollRef.current?.osInstance()?.elements().viewport
    if (viewport) {
      viewport.scrollTo({ top: 0 })
    }
  }, [selectedCharacterId])

  useEffect(() => {
    if (!scrollToBuildId) return
    const idx = entries.findIndex((e) => e.buildId === scrollToBuildId)
    const viewport = scrollRef.current?.osInstance()?.elements().viewport
    const row = containerRef.current?.querySelectorAll<HTMLElement>(`.${classes.tableRow}`)[idx]
    if (viewport && row) {
      viewport.scrollTo({ top: row.offsetTop - viewport.clientHeight * 0.20 })
    }
    useLeaderboardTabStore.setState({ scrollToBuildId: null })
  }, [scrollToBuildId, entries])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (useLeaderboardTabStore.getState().selectedBuildId) openTrialBuild()
      return
    }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()

    const state = useLeaderboardTabStore.getState()
    const list = state.visibleEntries
    if (list.length === 0) return

    const currentIdx = state.selectedBuildId
      ? list.findIndex((entry) => entry.buildId === state.selectedBuildId)
      : -1

    const nextIdx = e.key === 'ArrowDown'
      ? Math.min(currentIdx + 1, list.length - 1)
      : Math.max(currentIdx - 1, 0)

    if (nextIdx === currentIdx) return

    selectLeaderboardEntry(list[nextIdx].buildId)

    const viewport = scrollRef.current?.osInstance()?.elements().viewport
    const row = containerRef.current?.querySelectorAll<HTMLElement>(`.${classes.tableRow}`)[nextIdx]
    if (!viewport || !row) return

    const bounds = viewport.getBoundingClientRect()
    const item = row.getBoundingClientRect()
    if (item.top < bounds.top) viewport.scrollTop += item.top - bounds.top
    else if (item.bottom > bounds.bottom) viewport.scrollTop += item.bottom - bounds.bottom
  }, [openTrialBuild])

  if (entries.length === 0) {
    return <div className={classes.container} />
  }

  return (
    <div
      className={classes.container}
      ref={containerRef}
      role='listbox'
      aria-label={t(($) => $.Header.Title)}
      aria-activedescendant={selectedBuildId ? `leaderboard-rank-${selectedBuildId}` : undefined}
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      <OverlayScrollbarsComponent ref={scrollRef} className={classes.list} options={OVERLAY_SCROLLBAR_OPTIONS}>
        {entries.map((entry) => (
          <RankListEntry
            key={entry.buildId}
            entry={entry}
            isSelected={entry.buildId === selectedBuildId}
            onActivate={activateEntry}
          />
        ))}
      </OverlayScrollbarsComponent>
    </div>
  )
}
