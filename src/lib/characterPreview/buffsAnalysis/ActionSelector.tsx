import {
  ABILITY_COLORS,
  ACTION_COLORS,
} from 'lib/characterPreview/buffsAnalysis/abilityColors'
import classes from 'lib/characterPreview/buffsAnalysis/ActionSelector.module.css'
import {
  TEXT_DIM,
  TEXT_PRIMARY,
} from 'lib/characterPreview/buffsAnalysis/designContext'
import type { AbilityKind } from 'lib/optimization/rotation/turnAbilityConfig'
import { AbilityMeta } from 'lib/optimization/rotation/turnAbilityConfig'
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

export function ActionSelector({ rotationSteps, selectedAction, onActionChange, id }: {
  rotationSteps: RotationStepEntry[],
  selectedAction: number | null,
  onActionChange: (action: number | null) => void,
  id?: CharacterId,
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
    const kind = step.actionType as AbilityKind
    const label = AbilityMeta[kind]
      ? getAbilityLabel(kind, t, uniqueAbilityName)
      : step.actionType

    return {
      label: `${index + 1}. ${label}`,
      color: ACTION_COLORS[step.actionType as AbilityKind] ?? ABILITY_COLORS.ALL,
      isActive: selectedAction === index,
      onClick: () => onActionChange(index),
      index,
    }
  })
  const items = [defaultItem, ...stepItems]

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }} className={classes.selectorBar}>
      {items.map((item) => (
        <span
          key={item.index}
          onClick={item.onClick}
          className={`${classes.actionItem} ${item.isActive ? classes.actionItemActive : ''}`}
          style={{ color: item.isActive ? TEXT_PRIMARY : TEXT_DIM }}
        >
          {item.label}
        </span>
      ))}
    </div>
  )
}
