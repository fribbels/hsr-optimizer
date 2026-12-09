import { Assets } from 'lib/rendering/assets'
import type { LeaderboardTeammate } from 'lib/tabs/tabLeaderboard/leaderboardTabTypes'
import classes from 'lib/tabs/tabLeaderboard/LeaderboardTeamDisplay.module.css'
import { characterNameKey } from 'lib/utils/i18nUtils'
import { useTranslation } from 'react-i18next'

interface LeaderboardTeamDisplayProps {
  teammates: LeaderboardTeammate[]
  maxDisplay?: number
}

export function LeaderboardTeamDisplay({ teammates, maxDisplay = 3 }: LeaderboardTeamDisplayProps) {
  const { t } = useTranslation('gameData', { keyPrefix: 'Characters' })
  const displayed = teammates.slice(0, maxDisplay)

  return (
    <span className={classes.avatars}>
      {displayed.map(({ characterId }) => (
        <span key={characterId} className={classes.teamIconWrap}>
          <img
            className={classes.teamIcon}
            src={Assets.getCharacterAvatarById(characterId)}
            alt={t(($) => $[characterId][characterNameKey(characterId)])}
          />
        </span>
      ))}
    </span>
  )
}
