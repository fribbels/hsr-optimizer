import { IconChevronDown } from '@tabler/icons-react'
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
import { selectLeaderboardBuild } from 'lib/tabs/tabLeaderboard/leaderboardTabController'
import {
  useLeaderboardTrials,
  useOpenTrialBuild,
} from 'lib/tabs/tabLeaderboard/trials/leaderboardTrials'
import {
  type Languages,
  percentageToLocaleString,
} from 'lib/utils/i18nUtils'
import { truncate10ths } from 'lib/utils/mathUtils'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

const MS_PER_HOUR = 1000 * 60 * 60
const DIGEST_EVENTS = 2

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

function handleRowClick(event: TimelineEvent) {
  selectLeaderboardBuild(event.buildId, {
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
  const openTrialBuild = useOpenTrialBuild()
  const { activity } = useLeaderboardTrials()
  const [expanded, setExpanded] = useState(false)
  const { t: tGame, i18n } = useTranslation('gameData')
  const { t } = useTranslation('leaderboardTab', { keyPrefix: 'Timeline' })
  const displayed = events.slice(0, TIMELINE_MAX_EVENTS)

  document.documentElement.style.setProperty('--leaderboard-timeline-grid-width', getTimeColWidth(i18n.resolvedLanguage))

  if (displayed.length === 0) return null

  return (
    <div className={classes.feedContainer}>
      {activity === 'digest' && displayed.length > DIGEST_EVENTS
        ? (
          <button type='button' className={classes.digestToggle} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            <span className={classes.feedHeader}>{t(($) => $.Header)}</span>
            <span>{expanded ? displayed.length : `${DIGEST_EVENTS} / ${displayed.length}`}</span>
            <IconChevronDown size={15} />
          </button>
        )
        : <span className={classes.feedHeader}>{t(($) => $.Header)}</span>}
      <div className={classes.feedGrid}>
        {(activity === 'digest' && !expanded ? displayed.slice(0, DIGEST_EVENTS) : displayed).map((event) => {
          const characterId = event.characterId
          const nameKey = characterId.startsWith('80') ? 'LongName' : 'Name'
          const name = tGame(($) => $.Characters[characterId][nameKey])
          const scorePercent = percentageToLocaleString(truncate10ths(event.score * 100), 1)

          return (
            <button
              type='button'
              key={`${event.candidateId}#${event.configType}#${event.type}#${event.date}`}
              className={classes.feedRow}
              style={{ color: getLeaderboardRankColor(event.rank) }}
              onClick={() => {
                handleRowClick(event)
                openTrialBuild()
              }}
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
        })}
      </div>
    </div>
  )
}
