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
import { characterNameKey } from 'lib/utils/i18nUtils'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { CharacterId } from 'types/character'

const MOBILE_PRESET_SIZE = 44
const DESKTOP_PRESET_SIZE = 80
const DESKTOP_RERUN_PRESET_SIZE = 38

function presetButtonSize(compact: boolean, rerun: boolean): number {
  if (compact) return MOBILE_PRESET_SIZE
  return rerun ? DESKTOP_RERUN_PRESET_SIZE : DESKTOP_PRESET_SIZE
}

export function SimulationSidebar({
  open,
  compact,
  onToggle,
  onPresetClick,
}: {
  open: boolean,
  compact: boolean,
  onToggle: () => void,
  onPresetClick: (preset: Preset) => void,
}) {
  const presets = useMemo(() => presetCharacters(), [])
  const { t } = useTranslation('relicScorerTab')

  const presetList = (
    <div className={styles.simSidebarPanel}>
      {presets.map((preset) => {
        if (preset.custom) return <CustomPresetButton key='custom' compact={compact} onClick={() => onPresetClick(preset)} />
        if (preset.characterId == null) return null
        return (
          <CharacterPresetButton
            key={preset.characterId}
            characterId={preset.characterId}
            size={presetButtonSize(compact, preset.rerun ?? false)}
            onClick={() => onPresetClick(preset)}
          />
        )
      })}
    </div>
  )

  if (compact) {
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

function CustomPresetButton({ compact, onClick }: { compact: boolean, onClick: () => void }) {
  const { t } = useTranslation('relicScorerTab')
  const size = compact ? MOBILE_PRESET_SIZE : DESKTOP_PRESET_SIZE
  const iconSize = compact ? size - 4 : size
  return (
    <Flex justify='center' align='center'>
      <Button
        variant='transparent'
        p={0}
        aria-label={t(($) => $.MobileCard.CustomBuild)}
        onClick={onClick}
        style={{ width: size, height: size }}
      >
        <div className={styles.customPresetIcon} style={{ width: iconSize, height: iconSize }}>
          <IconPlus size={compact ? 20 : 28} />
        </div>
      </Button>
    </Flex>
  )
}

function CharacterPresetButton({ characterId, size, onClick }: { characterId: CharacterId, size: number, onClick: () => void }) {
  const { t } = useTranslation('gameData')
  return (
    <Button
      variant='transparent'
      p={0}
      aria-label={t(($) => $.Characters[characterId][characterNameKey(characterId)])}
      onClick={onClick}
      style={{ width: size, height: size, minWidth: size, display: 'inline-flex' }}
    >
      <img
        className={styles.presetImage}
        src={Assets.getCharacterAvatarById(characterId)}
        alt=''
      />
    </Button>
  )
}
