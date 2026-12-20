import {
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core'
import { translatedLabel } from 'lib/characterPreview/buffsAnalysis/buffUtils'
import { getAKeyConfig } from 'lib/optimization/engine/config/keys'
import { DAMAGE_TAG_FLAGS } from 'lib/optimization/engine/config/tag'
import {
  combatStatGroups,
  combatTargets,
} from 'lib/optimization/rotation/combatBuffOptions'
import css from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/Editor.module.css'
import { statIcon } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/EffectLabel'
import {
  damageName,
  t,
  targetName,
  tCommon,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import { ElementPicker } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/ElementPicker'
import { toggleElement } from 'lib/utils/arrayUtils'
import { useState } from 'react'
import type { CombatStatBuff } from 'types/form'

function FilterTitle({ label, count, onSelectAll }: { label: string, count: number, onSelectAll: () => void }) {
  const all = t(($) => $.All)
  return (
    <Group justify='space-between' mb={6}>
      <Text size='sm' fw={500}>{label}</Text>
      <UnstyledButton className={css.selectAll} aria-pressed={!count} onClick={onSelectAll} aria-label={`${all} ${label}`}>
        {count ? all : '✓ ' + all}
      </UnstyledButton>
    </Group>
  )
}

export function StatEditor({ buff, onChange }: { buff: CombatStatBuff, onChange: (buff: CombatStatBuff) => void }) {
  const [entry, setEntry] = useState<number | string | null>(null)
  const { damageTags, elementTags } = buff
  const config = getAKeyConfig(buff.statKey)
  return (
    <Stack gap={19} className={css.editor}>
      <div className={css.form}>
        <Select
          size='sm'
          label={t(($) => $.Stat)}
          searchable
          allowDeselect={false}
          maxDropdownHeight='min(540px, 55dvh)'
          comboboxProps={{ keepMounted: false }}
          value={buff.statKey}
          leftSection={statIcon(buff.statKey)}
          classNames={{ group: css.statGroup }}
          renderOption={({ option }) => (
            <Group gap={8} wrap='nowrap'>
              <span className={css.statIcon}>{statIcon(option.value)}</span>
              {option.label}
            </Group>
          )}
          data={combatStatGroups.map((keys) => ({
            group: null,
            items: keys.map((value) => ({ value, label: translatedLabel(value) })),
          }))}
          onChange={(statKey) => {
            if (statKey != null) onChange({ ...buff, statKey, ...(getAKeyConfig(statKey).hit ? {} : { damageTags: [], elementTags: [] }) })
          }}
        />
        <NumberInput
          size='sm'
          label={t(($) => $.Amount)}
          error={buff.value === 0 ? '≠ 0' : undefined}
          hideControls
          suffix={config.flat ? '' : '%'}
          value={entry ?? (buff.value || '')}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={() => setEntry(null)}
          onChange={(value) => {
            setEntry(value)
            onChange({ ...buff, value: Number(value) || 0 })
          }}
        />
      </div>
      <Select
        size='sm'
        label={t(($) => $.Target)}
        maxDropdownHeight='min(360px, 45dvh)'
        data={combatTargets.map((value) => ({ value, label: targetName(value) }))}
        allowDeselect={false}
        comboboxProps={{ keepMounted: false }}
        value={buff.targetTag}
        onChange={(targetTag) => {
          if (targetTag != null) onChange({ ...buff, targetTag })
        }}
      />
      {config.hit && (
        <>
          <div>
            <FilterTitle label={t(($) => $.Types)} count={damageTags.length} onSelectAll={() => onChange({ ...buff, damageTags: [] })} />
            <div className={css.grid}>
              {DAMAGE_TAG_FLAGS.map((tag) => (
                <UnstyledButton
                  key={tag}
                  className={css.choice}
                  aria-pressed={damageTags.includes(tag)}
                  onClick={() => onChange({ ...buff, damageTags: toggleElement(damageTags, tag) })}
                >
                  {damageName(tag)}
                </UnstyledButton>
              ))}
            </div>
          </div>
          <div>
            <FilterTitle label={tCommon(($) => $.Element)} count={elementTags.length} onSelectAll={() => onChange({ ...buff, elementTags: [] })} />
            <ElementPicker value={elementTags} onChange={(tags) => onChange({ ...buff, elementTags: tags })} />
          </div>
        </>
      )}
    </Stack>
  )
}
