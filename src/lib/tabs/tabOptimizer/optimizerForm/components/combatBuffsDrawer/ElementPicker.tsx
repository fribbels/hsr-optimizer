import { UnstyledButton } from '@mantine/core'
import { IconCircleOff } from '@tabler/icons-react'
import { ElementTag } from 'lib/optimization/engine/config/tag'
import {
  type CombatElement,
  combatElements,
} from 'lib/optimization/rotation/combatBuffOptions'
import { Assets } from 'lib/rendering/assets'
import css from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/Editor.module.css'
import {
  elementName,
  tCommon,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import { toggleElement } from 'lib/utils/arrayUtils'

type Props =
  | { single?: false, value: CombatElement[], onChange: (tags: CombatElement[]) => void }
  | { single: true, value: ElementTag, onChange: (tag: ElementTag) => void }

export function ElementPicker({ single, value, onChange }: Props) {
  return (
    <div className={css.icons} data-single={!!single} role='group' aria-label={tCommon(($) => $.Element)}>
      {combatElements.map((tag) => {
        const active = single ? value === tag : value.includes(tag)
        return (
          <UnstyledButton
            key={tag}
            className={css.element}
            aria-pressed={active}
            onClick={() => {
              if (single) onChange(tag)
              else onChange(toggleElement(value, tag))
            }}
          >
            <img src={Assets.getElement(ElementTag[tag])} alt='' width={24} height={24} />
            <span>{elementName(tag)}</span>
          </UnstyledButton>
        )
      })}
      {single && (
        <UnstyledButton
          className={css.element}
          aria-pressed={value === ElementTag.None}
          onClick={() => onChange(ElementTag.None)}
        >
          <IconCircleOff size={21} />
          <span>{tCommon(($) => $.None)}</span>
        </UnstyledButton>
      )}
    </div>
  )
}
