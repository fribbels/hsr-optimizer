import { UnstyledButton } from '@mantine/core'
import { Assets } from 'lib/rendering/assets'
import classes from 'lib/tabs/tabLeaderboard/CollapsedCharacterStrip.module.css'
import { selectLeaderboardCharacter } from 'lib/tabs/tabLeaderboard/leaderboardTabController'
import { useLeaderboardTabStore } from 'lib/tabs/tabLeaderboard/useLeaderboardTabStore'
import { useTranslation } from 'react-i18next'

export function CollapsedCharacterStrip({ onSelect }: { onSelect?: () => void }) {
  const { t } = useTranslation('gameData', { keyPrefix: 'Characters' })
  const characters = useLeaderboardTabStore((s) => s.sortedCharacters)
  const selectedId = useLeaderboardTabStore((s) => s.selectedCharacterId)

  return (
    <div className={classes.container}>
      {characters.map((id) => (
        <UnstyledButton
          key={id}
          className={`${classes.icon} ${id === selectedId ? classes.iconSelected : ''}`}
          aria-pressed={id === selectedId}
          onClick={() => {
            selectLeaderboardCharacter(id)
            onSelect?.()
          }}
        >
          <img src={Assets.getCharacterAvatarById(id)} className={classes.avatar} alt={t(($) => $[id][id.startsWith('80') ? 'LongName' : 'Name'])} />
        </UnstyledButton>
      ))}
    </div>
  )
}
