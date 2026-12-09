import type { TFunction } from 'i18next'
import { AEON_SCORE } from 'leaderboard/shared/publicBoardLimits'
import {
  TIMELINE_MAX_EVENTS,
  TimelineEventType,
} from 'leaderboard/timeline/timelineTypes'
import type { TimelineEvent } from 'leaderboard/timeline/timelineTypes'
import { Assets } from 'lib/rendering/assets'
import classes from 'lib/tabs/tabLeaderboard/LeaderboardHeader.module.css'
import { getLeaderboardRankColor } from 'lib/tabs/tabLeaderboard/leaderboardRankColor'
import { openLeaderboardBuild } from 'lib/tabs/tabLeaderboard/leaderboardTabController'
import {
  characterNameKey,
  type Languages,
  percentageToLocaleString,
} from 'lib/utils/i18nUtils'
import { truncate10ths } from 'lib/utils/mathUtils'
import { moveFocusAmongButtons } from 'lib/utils/rovingFocus'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

const MS_PER_HOUR = 1000 * 60 * 60

type TimelineTFunction = TFunction<'leaderboardTab', 'Timeline'>

function formatRelativeTime(dateString: string, t: TimelineTFunction): string {
  const diffMs = Date.now() - new Date(dateString).getTime()
  if (diffMs < 0) {
    return t(($) => $.HoursAgo, {
      count: 0,
    })
  }

  const hours = Math.floor(diffMs / MS_PER_HOUR)
  if (hours < 1) {
    return t(($) => $.HoursAgo, {
      count: 1,
    })
  }
  if (hours < 24) {
    return t(($) => $.HoursAgo, {
      count: hours,
    })
  }

  return t(($) => $.DaysAgo, {
    count: Math.floor(hours / 24),
  })
}

function renderScoreDelta(event: TimelineEvent, t: TimelineTFunction) {
  if (event.type === TimelineEventType.NEW_CHARACTER) {
    return <span>{t(($) => $.New)}</span>
  }
  const clampedPrevious = Math.max(event.previousScore, AEON_SCORE)
  const delta = (event.score - clampedPrevious) * 100
  return <span>+{percentageToLocaleString(delta, 1)}</span>
}

function openEventBuild(event: TimelineEvent) {
  openLeaderboardBuild(event.buildId, {
    characterId: event.characterId,
    configType: event.configType,
  })
}

function getTimeColWidth(resolvedLanguage?: string) {
  switch (resolvedLanguage as Languages | undefined) {
    case 'zh_CN':
    case 'zh_TW':
      return '40px'
    default:
      return '20px'
  }
}

export function TimelineFeed({ events }: { events: TimelineEvent[] }) {
  const { t, i18n } = useTranslation('leaderboardTab', { keyPrefix: 'Timeline' })
  const displayed = events.slice(0, TIMELINE_MAX_EVENTS)

  if (displayed.length === 0) return null

  return (
    <div
      className={`${classes.glassPanel} ${classes.timelinePanel}`}
      style={{ '--timeline-time-width': getTimeColWidth(i18n.resolvedLanguage) } as CSSProperties}
    >
      <div className={classes.feedContainer}>
        <span className={classes.panelHeading}>{t(($) => $.Header)}</span>
        {/* One tab stop for the whole feed. Arrow keys move between rows. */}
        <div className={classes.feedGrid} onKeyDown={moveFocusAmongButtons}>
          {displayed.map((event, index) => (
            <TimelineFeedRow
              key={`${event.candidateId}#${event.configType}#${event.type}#${event.date}`}
              event={event}
              tabStop={index === 0}
              t={t}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function TimelineFeedRow({ event, tabStop, t }: { event: TimelineEvent, tabStop: boolean, t: TimelineTFunction }) {
  const { t: tGame } = useTranslation('gameData')
  const characterId = event.characterId
  const name = tGame(($) => $.Characters[characterId][characterNameKey(characterId)])
  const scorePercent = percentageToLocaleString(truncate10ths(event.score * 100), 1)

  return (
    <button
      type='button'
      tabIndex={tabStop ? 0 : -1}
      className={classes.feedRow}
      style={{ color: getLeaderboardRankColor(event.rank) }}
      onClick={() => openEventBuild(event)}
    >
      <span className={classes.cellTime}>{formatRelativeTime(event.date, t)}</span>
      <span className={classes.cellDivider} />
      <span className={classes.cellRankDelta}># {event.rank}</span>
      <img
        alt=''
        src={Assets.getCharacterAvatarById(characterId)}
        className={classes.cellAvatar}
      />
      <span className={classes.cellName}>{name}</span>
      <span className={classes.cellScore}>{scorePercent}</span>
      <span className={classes.cellScoreDelta}>{renderScoreDelta(event, t)}</span>
    </button>
  )
}
