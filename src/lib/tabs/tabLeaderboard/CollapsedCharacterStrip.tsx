import { UnstyledButton } from '@mantine/core'
import { Assets } from 'lib/rendering/assets'
import classes from 'lib/tabs/tabLeaderboard/CollapsedCharacterStrip.module.css'
import { selectLeaderboardCharacter } from 'lib/tabs/tabLeaderboard/leaderboardTabController'
import { useLeaderboardTabStore } from 'lib/tabs/tabLeaderboard/useLeaderboardTabStore'
import { characterNameKey } from 'lib/utils/i18nUtils'
import { moveFocusAmongButtons } from 'lib/utils/rovingFocus'
import {
  useLayoutEffect,
  useRef,
} from 'react'
import { useTranslation } from 'react-i18next'

// Vertical beside the rank list when side by side, or a horizontal ribbon above it when the layout stacks.
export function CollapsedCharacterStrip({ horizontal }: { horizontal: boolean }) {
  const { t } = useTranslation('gameData', { keyPrefix: 'Characters' })
  const characters = useLeaderboardTabStore((s) => s.sortedCharacters)
  const selectedId = useLeaderboardTabStore((s) => s.selectedCharacterId)
  const stripRef = useRef<HTMLDivElement>(null)
  // One tab stop: the selected character, or the first before anything is selected.
  const tabStopId = selectedId ?? characters[0]

  // Keep the selected character in view. Scrolling the strip itself, unlike scrollIntoView, never moves the page.
  useLayoutEffect(() => {
    const strip = stripRef.current
    const icon = strip?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!strip || !icon) return

    if (horizontal) {
      const start = icon.offsetLeft
      if (start < strip.scrollLeft || start + icon.offsetWidth > strip.scrollLeft + strip.clientWidth) {
        strip.scrollLeft = start - (strip.clientWidth - icon.offsetWidth) / 2
      }
    } else {
      const start = icon.offsetTop
      if (start < strip.scrollTop || start + icon.offsetHeight > strip.scrollTop + strip.clientHeight) {
        strip.scrollTop = start - (strip.clientHeight - icon.offsetHeight) / 2
      }
    }
  }, [selectedId, horizontal])

  return (
    <div ref={stripRef} className={`${classes.container} ${horizontal ? classes.horizontal : ''}`} onKeyDown={moveFocusAmongButtons}>
      {characters.map((id) => (
        <UnstyledButton
          key={id}
          className={`${classes.icon} ${id === selectedId ? classes.iconSelected : ''}`}
          aria-current={id === selectedId || undefined}
          tabIndex={id === tabStopId ? 0 : -1}
          onClick={() => selectLeaderboardCharacter(id)}
        >
          <img src={Assets.getCharacterAvatarById(id)} className={classes.avatar} alt={t(($) => $[id][characterNameKey(id)])} />
        </UnstyledButton>
      ))}
    </div>
  )
}
