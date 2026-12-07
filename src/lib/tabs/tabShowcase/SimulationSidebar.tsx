import {
  Button,
  Flex,
} from '@mantine/core'
import {
  IconFlask,
  IconPlus,
} from '@tabler/icons-react'
import { Assets } from 'lib/rendering/assets'
import styles from 'lib/tabs/tabShowcase/ShowcaseTab.module.css'
import {
  type Preset,
  presetCharacters,
} from 'lib/tabs/tabShowcase/showcaseTabController'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

const MOBILE_PRESET_SIZE = 44

export function SimulationSidebar({
  open,
  isNarrow,
  onToggle,
  onPresetClick,
}: {
  open: boolean,
  isNarrow: boolean,
  onToggle: () => void,
  onPresetClick: (preset: Preset) => void,
}) {
  const presets = useMemo(() => presetCharacters(), [])
  const { t } = useTranslation('relicScorerTab')
  const { t: tGame } = useTranslation('gameData')

  const presetList = (
    <div className={styles.simSidebarPanel}>
      {presets.map((preset) => {
        if (preset.custom) {
          const size = isNarrow ? MOBILE_PRESET_SIZE : 80
          const iconSize = size - 4
          return (
            <Flex key='custom' justify='center' align='center'>
              <Button
                variant='transparent'
                p={0}
                aria-label={t(($) => $.MobileCard.CustomBuild)}
                onClick={() => onPresetClick(preset)}
                style={{ width: size, height: size }}
              >
                <div className={styles.customPresetIcon} style={{ width: iconSize, height: iconSize }}>
                  <IconPlus size={isNarrow ? 20 : 28} />
                </div>
              </Button>
            </Flex>
          )
        }

        const { characterId } = preset
        if (characterId == null) return null
        const size = isNarrow ? MOBILE_PRESET_SIZE : preset.rerun ? 38 : 80
        return (
          <Button
            key={characterId}
            variant='transparent'
            p={0}
            aria-label={tGame(($) => $.Characters[characterId].Name)}
            onClick={() => onPresetClick(preset)}
            style={{ width: size, height: size, minWidth: size, display: 'inline-flex' }}
          >
            <img
              className={styles.presetImage}
              src={Assets.getCharacterAvatarById(characterId)}
              alt=''
            />
          </Button>
        )
      })}
    </div>
  )

  if (isNarrow) {
    return (
      <div className={styles.simPresetStrip}>
        <span>{t(($) => $.MobileCard.ExperimentalBuilds)}</span>
        {presetList}
      </div>
    )
  }

  return (
    <div className={styles.simSidebar}>
      <Flex direction='column' align='center' gap={8}>
        <Button
          className={styles.toggleButton}
          onClick={onToggle}
          variant='default'
          aria-label={t(($) => $.SimulateRelics)}
          style={{ width: 80, height: 40, margin: '0 8px' }}
        >
          <IconFlask size={28} />
        </Button>
        {open && presetList}
      </Flex>
    </div>
  )
}
