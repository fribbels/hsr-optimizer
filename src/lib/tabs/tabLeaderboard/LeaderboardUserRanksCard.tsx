import { LEADERBOARD_FILTER_ALL } from 'leaderboard/shared/eidolonConfig'
import { loadCharacterData } from 'lib/tabs/tabLeaderboard/leaderboardDataLoader'
import classes from 'lib/tabs/tabLeaderboard/LeaderboardHeader.module.css'
import { getLeaderboardRankColor } from 'lib/tabs/tabLeaderboard/leaderboardRankColor'
import { selectLeaderboardCharacter } from 'lib/tabs/tabLeaderboard/leaderboardTabController'
import {
  type LoadedLeaderboardCharacter,
  lookupUserLeaderboardRanks,
  type UserLeaderboardRank,
} from 'lib/tabs/tabLeaderboard/leaderboardUidLookup'
import {
  useLeaderboardTrials,
  useOpenTrialBuild,
} from 'lib/tabs/tabLeaderboard/trials/leaderboardTrials'
import { sampleUserRanks } from 'lib/tabs/tabLeaderboard/trials/sampleUserRanks'
import { useLeaderboardTabStore } from 'lib/tabs/tabLeaderboard/useLeaderboardTabStore'
import { getUserRankBuildDetails } from 'lib/tabs/tabLeaderboard/userRankBuildDetails'
import {
  type UserRankColumn,
  UserRanksLineup,
} from 'lib/tabs/tabLeaderboard/UserRanksLineup'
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

const STATUS_MESSAGE_KEYS: Record<Exclude<UserRanksStatus, UserRanksStatus.READY>, StatusKey> = {
  [UserRanksStatus.NO_UID]: 'NoUid',
  [UserRanksStatus.INVALID_UID]: 'InvalidUid',
  [UserRanksStatus.LOADING]: 'Loading',
  [UserRanksStatus.UNAVAILABLE]: 'Unavailable',
}

export function LeaderboardUserRanksCard() {
  const { sample, aeons } = useLeaderboardTrials()
  const openTrialBuild = useOpenTrialBuild()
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
  const { t: tCommon } = useTranslation('common')

  useEffect(() => {
    if (import.meta.env.DEV && sample !== 'saved') {
      const count = { zero: 0, one: 1, two: 2, eight: 8 }[sample]
      setState(
        loading ? { status: UserRanksStatus.LOADING } : { status: UserRanksStatus.READY, ranks: sampleUserRanks(availableCharacters, count, topNPublic) },
      )
      return
    }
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
  }, [availableCharacters, loading, sample, scorerId, topNPublic])

  if (state.status !== UserRanksStatus.READY || state.ranks.length === 0) {
    if (state.status === UserRanksStatus.READY && aeons === 'original') return null
    const message = state.status === UserRanksStatus.READY ? tCommon(($) => $.NoResults) : t(($) => $.Status[STATUS_MESSAGE_KEYS[state.status]])
    return (
      <div className={`${classes.glassPanel} ${classes.userRanksPanel}`} data-aeons={aeons}>
        <div className={classes.rankContainer}>
          <div className={classes.rankHeaderRow}>
            <span className={classes.feedHeader}>{t(($) => $.Header)}</span>
          </div>
          <div className={classes.rankState}>{message}</div>
        </div>
      </div>
    )
  }

  const columns: UserRankColumn[] = state.ranks.map((rank) => {
    const isTeamRank = rank.teamId !== LEADERBOARD_FILTER_ALL
    const build = getUserRankBuildDetails(rank)
    return {
      key: `${rank.characterId}#${rank.configType}`,
      characterId: rank.characterId,
      name: tGame(($) => $.Characters[rank.characterId].Name),
      roleLabel: tConfig(($) => $[rank.configType]),
      rank: rank.rank,
      rankLabel: isTeamRank
        ? t(($) => $.TeamRankLabel, { rank: rank.rank })
        : t(($) => $.AllTeamsRankLabel, { rank: rank.rank }),
      scoreLabel: percentageToLocaleString(truncate10ths(rank.score * 100), 1),
      tierColor: getLeaderboardRankColor(rank.rank),
      teamRankTitle: isTeamRank ? t(($) => $.BestTeamRank) : undefined,
      lightConeId: build.lightConeId,
      buildLabel: `${tCommon(($) => $.EidolonNShort, { eidolon: build.eidolon })} ${
        tCommon(($) => $.SuperimpositionNShort, { superimposition: build.superimposition })
      }`,
      lightConeStrip: build.lightConeStrip,
      onSelect: () => {
        selectRank(rank)
        openTrialBuild()
      },
    }
  })

  return <UserRanksLineup columns={columns} title={t(($) => $.Header)} />
}
