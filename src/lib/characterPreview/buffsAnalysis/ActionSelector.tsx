import {
  ABILITY_COLORS,
  ACTION_COLORS,
} from 'lib/characterPreview/buffsAnalysis/abilityColors'
import classes from 'lib/characterPreview/buffsAnalysis/ActionSelector.module.css'
import {
  TEXT_DIM,
  TEXT_PRIMARY,
} from 'lib/characterPreview/buffsAnalysis/buffsAnalysisContext'
import type { RotationStepEntry } from 'lib/simulations/combatBuffsAnalysis'
import {
  getAbilityLabel,
  getUniqueAbilityName,
} from 'lib/utils/displayUtils'
import { useTranslation } from 'react-i18next'
import type { CharacterId } from 'types/character'

type ActionItem = {
  label: string,
  color: string,
  isActive: boolean,
  onClick: () => void,
  index: number,
}

export function ActionSelector({ rotationSteps, selectedAction, onActionChange, id, compact }: {
  rotationSteps: RotationStepEntry[],
  selectedAction: number | null,
  onActionChange: (action: number | null) => void,
  id?: CharacterId,
  compact: boolean,
}) {
  const { t } = useTranslation('optimizerTab')
  const { t: tGameData } = useTranslation('gameData')

  if (rotationSteps.length <= 1) return null

  const defaultItem: ActionItem = {
    label: t(($) => $.ExpandedDataPanel.BuffsAnalysisDisplay.DefaultAction),
    color: ABILITY_COLORS.ALL,
    isActive: selectedAction === null,
    onClick: () => onActionChange(null),
    index: -1,
  }

  const uniqueAbilityName = getUniqueAbilityName(tGameData, id)
  const stepItems: ActionItem[] = rotationSteps.map((step, index) => {
    const { actionType } = step
    const label = getAbilityLabel(actionType, t, uniqueAbilityName)

    return {
      label: `${index + 1}. ${label}`,
      color: ACTION_COLORS[actionType] ?? ABILITY_COLORS.ALL,
      isActive: selectedAction === index,
      onClick: () => onActionChange(index),
      index,
    }
  })
  const items = [defaultItem, ...stepItems]

  return (
    <div
      style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}
      className={`${classes.selectorBar} ${compact ? classes.compact : ''}`}
    >
      {items.map((item) => (
        <button
          key={item.index}
          type='button'
          aria-pressed={item.isActive}
          onClick={item.onClick}
          className={`${classes.actionItem} ${item.isActive ? classes.actionItemActive : ''}`}
          style={{ color: item.isActive ? TEXT_PRIMARY : TEXT_DIM }}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
