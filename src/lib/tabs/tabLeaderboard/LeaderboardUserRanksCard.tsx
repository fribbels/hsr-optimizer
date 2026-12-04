import { LEADERBOARD_FILTER_ALL } from 'leaderboard/shared/eidolonConfig'
import { Assets } from 'lib/rendering/assets'
import { loadCharacterData } from 'lib/tabs/tabLeaderboard/leaderboardDataLoader'
import classes from 'lib/tabs/tabLeaderboard/LeaderboardHeader.module.css'
import { getLeaderboardRankColor } from 'lib/tabs/tabLeaderboard/leaderboardRankColor'
import { selectLeaderboardCharacter } from 'lib/tabs/tabLeaderboard/leaderboardTabController'
import {
  type LoadedLeaderboardCharacter,
  lookupUserLeaderboardRanks,
  type UserLeaderboardRank,
} from 'lib/tabs/tabLeaderboard/leaderboardUidLookup'
import { useLeaderboardTabStore } from 'lib/tabs/tabLeaderboard/useLeaderboardTabStore'
import { useShowcaseTabStore } from 'lib/tabs/tabShowcase/useShowcaseTabStore'
import { percentageToLocaleString } from 'lib/utils/i18nUtils'
import { truncate10ths } from 'lib/utils/mathUtils'
import { validateUuid } from 'lib/utils/miscUtils'
import {
  useEffect,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'

enum UserRanksStatus {
  NO_UID = 'NO_UID',
  INVALID_UID = 'INVALID_UID',
  LOADING = 'LOADING',
  READY = 'READY',
  UNAVAILABLE = 'UNAVAILABLE',
}

type UserRanksState =
  | { status: UserRanksStatus.NO_UID }
  | { status: UserRanksStatus.INVALID_UID }
  | { status: UserRanksStatus.LOADING }
  | { status: UserRanksStatus.READY, ranks: UserLeaderboardRank[] }
  | { status: UserRanksStatus.UNAVAILABLE }

function selectRank(rank: UserLeaderboardRank) {
  selectLeaderboardCharacter(rank.characterId, {
    configType: rank.configType,
    teamId: rank.teamId,
    buildId: rank.buildId,
  })
}

type StatusKey = 'NoUid' | 'InvalidUid' | 'Loading' | 'Unavailable'

const STATUS_MESSAGE_KEYS: Partial<Record<UserRanksStatus, StatusKey>> = {
  [UserRanksStatus.NO_UID]: 'NoUid',
  [UserRanksStatus.INVALID_UID]: 'InvalidUid',
  [UserRanksStatus.LOADING]: 'Loading',
  [UserRanksStatus.UNAVAILABLE]: 'Unavailable',
}

export function LeaderboardUserRanksCard() {
  const scorerId = useShowcaseTabStore((state) => state.savedSession.scorerId)
  const { availableCharacters, loading, topNPublic } = useLeaderboardTabStore(useShallow((state) => ({
    availableCharacters: state.availableCharacters,
    loading: state.loading,
    topNPublic: state.topNPublic,
  })))
  const [state, setState] = useState<UserRanksState>({ status: UserRanksStatus.LOADING })
  const { t: tGame } = useTranslation('gameData')
  const { t } = useTranslation('leaderboardTab', { keyPrefix: 'UserRanks' })
  const { t: tConfig } = useTranslation('leaderboardTab', { keyPrefix: 'ConfigTypes' })

  useEffect(() => {
    if (!scorerId) {
      setState({ status: UserRanksStatus.NO_UID })
      return
    }

    const uid = validateUuid(scorerId)
    if (!uid) {
      setState({ status: UserRanksStatus.INVALID_UID })
      return
    }

    if (loading) {
      setState({ status: UserRanksStatus.LOADING })
      return
    }

    const loadedCharacters: LoadedLeaderboardCharacter[] = []
    for (const characterId of availableCharacters) {
      const characterData = loadCharacterData(characterId)
      if (characterData) loadedCharacters.push({ characterId, characterData })
    }
    if (loadedCharacters.length === 0) {
      setState({ status: UserRanksStatus.UNAVAILABLE })
      return
    }

    let cancelled = false
    setState({ status: UserRanksStatus.LOADING })
    void lookupUserLeaderboardRanks(uid, loadedCharacters, topNPublic)
      .then((ranks) => {
        if (!cancelled) setState({ status: UserRanksStatus.READY, ranks })
      })
      .catch(() => {
        if (!cancelled) setState({ status: UserRanksStatus.UNAVAILABLE })
      })

    return () => {
      cancelled = true
    }
  }, [availableCharacters, loading, scorerId, topNPublic])

  if (state.status === UserRanksStatus.READY && state.ranks.length === 0) return null

  const messageKey = STATUS_MESSAGE_KEYS[state.status]

  return (
    <div className={`${classes.glassPanel} ${classes.userRanksPanel}`}>
      <div className={classes.rankContainer}>
        <div className={classes.rankHeaderRow}>
          <span className={classes.feedHeader}>{t($ => $.Header)}</span>
        </div>

        {messageKey && <div className={classes.rankState}>{t($ => $.Status[messageKey])}</div>}

        {state.status === UserRanksStatus.READY && state.ranks.length > 0 && (
          <div className={classes.rankGrid}>
            {state.ranks.map((rank) => {
              const nameKey = rank.characterId.startsWith('80') ? 'LongName' : 'Name'
              const name = tGame($ => $.Characters[rank.characterId][nameKey])
              const isTeamRank = rank.teamId !== LEADERBOARD_FILTER_ALL
              const rankTitle = isTeamRank ? t(($) => $.BestTeamRank) : undefined
              const rankLabel = isTeamRank
                ? t(($) => $.TeamRankLabel, { rank: rank.rank })
                : t(($) => $.AllTeamsRankLabel, { rank: rank.rank })

              return (
                <button
                  type='button'
                  key={`${rank.characterId}#${rank.configType}`}
                  className={classes.rankRow}
                  style={{ color: getLeaderboardRankColor(rank.rank) }}
                  onClick={() => selectRank(rank)}
                >
                  <span
                    className={classes.rankNumber}
                    title={rankTitle}
                    aria-label={rankLabel}
                  >
                    # {rank.rank}
                    {isTeamRank && ' ᵀ'}
                  </span>
                  <img
                    src={Assets.getCharacterAvatarById(rank.characterId)}
                    className={classes.rankAvatar}
                    alt=''
                  />
                  <span className={classes.rankName}>{name}</span>
                  <span className={classes.rankConfig}>{tConfig($ => $[rank.configType])}</span>
                  <span className={classes.rankScore}>{percentageToLocaleString(truncate10ths(rank.score * 100), 1)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
