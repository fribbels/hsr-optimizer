import { Assets } from 'lib/rendering/assets'
import styles from 'lib/tabs/tabShowcase/ShowcaseTab.module.css'
import type { ShowcaseTabCharacter } from 'lib/tabs/tabShowcase/showcaseTabTypes'
import { characterNameKey } from 'lib/utils/i18nUtils'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

export const ShowcasePortraitRow = memo(function ShowcasePortraitRow({
  characters,
  selectedIndex,
  onSelect,
}: {
  characters: ShowcaseTabCharacter[],
  selectedIndex: number,
  onSelect: (index: number) => void,
}) {
  const { t } = useTranslation('gameData')
  const { t: tShowcase } = useTranslation('relicScorerTab')

  return (
    <div className={styles.profileRoster}>
      <span className={styles.profileRosterLabel}>{tShowcase(($) => $.MobileCard.ProfileCharacters)}</span>
      <div className={styles.portraitRow}>
        {characters.map((char, index) => (
          <button
            key={char.id + '-' + index}
            type='button'
            className={styles.portraitButton}
            aria-label={t(($) => $.Characters[char.id][characterNameKey(char.id)])}
            aria-pressed={index === selectedIndex}
            onClick={() => onSelect(index)}
          >
            <img
              className={styles.portraitImage}
              src={Assets.getCharacterAvatarById(char.id)}
              alt=''
            />
          </button>
        ))}
      </div>
    </div>
  )
})
