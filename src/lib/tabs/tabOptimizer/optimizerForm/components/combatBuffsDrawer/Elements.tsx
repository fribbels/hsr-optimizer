import { UnstyledButton } from '@mantine/core'
import { IconCircleOff } from '@tabler/icons-react'
import { ElementTag } from 'lib/optimization/engine/config/tag'
import { combatElements } from 'lib/optimization/rotation/combatBuffOptions'
import { Assets } from 'lib/rendering/assets'
import css from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/Editor.module.css'
import {
  elementName,
  t,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import type { CombatStatBuff } from 'types/form'
type Tags = CombatStatBuff['elementTags']
type Props = { single?: false, value: Tags, onChange: (tags: Tags) => void } | { single: true, value: ElementTag, onChange: (tag: ElementTag) => void }
export function Elements({ single, value, onChange }: Props) {
  return (
    <div className={css.editor}>
      <div className={css.icons} data-single={!!single} role='group' aria-label={single ? t(($) => $.Element) : t(($) => $.Elements)}>
        {combatElements.map((tag) => {
          const active = single ? value === tag : value.includes(tag)
          return (
            <UnstyledButton
              key={tag}
              className={css.element}
              aria-pressed={active}
              onClick={() => {
                if (single) onChange(tag)
                else {onChange(
                    active
                      ? value.filter((v) => v !== tag)
                      : [...value, tag],
                  )}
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
            aria-label={t(($) => $.NoElement)}
            title={t(($) => $.NoElement)}
            aria-pressed={value === ElementTag.None}
            onClick={() => onChange(ElementTag.None)}
          >
            <IconCircleOff size={21} />
            <span>{t(($) => $.None)}</span>
          </UnstyledButton>
        )}
      </div>
    </div>
  )
}
