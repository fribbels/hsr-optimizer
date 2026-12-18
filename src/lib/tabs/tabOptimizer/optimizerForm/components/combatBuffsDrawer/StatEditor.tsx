import {
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core'
import {
  AKeyNames,
  getAKeyConfig,
} from 'lib/optimization/engine/config/keys'
import {
  combatDamageTypes,
  combatTargets,
} from 'lib/optimization/rotation/combatBuffOptions'
import css from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/Editor.module.css'
import {
  damageName,
  type Stat,
  statLabel,
  t,
  targetName,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import { Elements } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/Elements'
import { useState } from 'react'
import type { CombatStatBuff } from 'types/form'

const attack: Stat[] = ['ATK_P', 'ATK', 'CR', 'CD', 'SPD', 'SPD_P', 'CR_BOOST', 'CD_BOOST']
const damage: Stat[] = ['BOOST', 'DEF_PEN', 'RES_PEN', 'VULNERABILITY', 'FINAL_DMG_BOOST', 'TRUE_DMG_MODIFIER']
const defense: Stat[] = ['HP_P', 'HP', 'DEF_P', 'DEF', 'DMG_RED', 'EHP']
const special: Stat[] = ['BE', 'BREAK_EFFICIENCY_BOOST', 'SUPER_BREAK_MODIFIER', 'ELATION', 'MERRYMAKING']
const effects: Stat[] = ['EHR', 'RES', 'EFFECT_RES_PEN', 'ERR', 'OHB']
const elements: Stat[] = [
  'PHYSICAL_DMG_BOOST',
  'FIRE_DMG_BOOST',
  'ICE_DMG_BOOST',
  'LIGHTNING_DMG_BOOST',
  'WIND_DMG_BOOST',
  'QUANTUM_DMG_BOOST',
  'IMAGINARY_DMG_BOOST',
]
const primary = new Set([...attack, ...damage, ...defense, ...special, ...effects, ...elements])
const advanced = AKeyNames.filter((key) => !primary.has(key))
function category(group: string, keys: Stat[]) {
  return { group, items: keys.map((value) => ({ value, label: statLabel(value) })) }
}
function FilterTitle({ label, count, reset }: { label: string, count: number, reset: () => void }) {
  return (
    <Group justify='space-between' mb={6}>
      <Text size='sm' fw={500}>{label}</Text>
      <UnstyledButton className={css.reset} aria-pressed={!count} onClick={reset} aria-label={t(($) => $.All) + ' ' + label}>
        {count ? t(($) => $.Reset) : '✓ ' + t(($) => $.All)}
      </UnstyledButton>
    </Group>
  )
}
export function StatEditor({ buff, onChange }: { buff: CombatStatBuff, onChange: (buff: CombatStatBuff) => void }) {
  const [entry, setEntry] = useState<number | string | null>(null)
  const tags = buff.damageTags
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
          data={[
            category(t(($) => $.Attack), attack),
            category(t(($) => $.Damage), damage),
            category(t(($) => $.Defense), defense),
            category(t(($) => $.BreakElation), special),
            category(
              t(($) => $.Effects),
              effects,
            ),
            category(t(($) => $.Elemental), elements),
            category(t(($) => $.Advanced), advanced),
          ]}
          onChange={(statKey) => {
            if (statKey != null) onChange({ ...buff, statKey, ...(getAKeyConfig(statKey).hit ? {} : { damageTags: [], elementTags: [] }) })
          }}
        />
        <NumberInput
          size='sm'
          label={t(($) => $.Amount)}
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
      {config.hit
        ? (
          <>
            <div>
              <FilterTitle label={t(($) => $.Types)} count={tags.length} reset={() => onChange({ ...buff, damageTags: [] })} />
              <div className={css.grid}>
                {combatDamageTypes.map((tag) => (
                  <UnstyledButton
                    key={tag}
                    className={css.choice}
                    aria-pressed={tags.includes(tag)}
                    onClick={() =>
                      onChange({
                        ...buff,
                        damageTags: tags.includes(tag)
                          ? tags.filter((v) => v !== tag)
                          : [...tags, tag],
                      })}
                  >
                    {damageName(tag)}
                  </UnstyledButton>
                ))}
              </div>
            </div>
            <div>
              <FilterTitle label={t(($) => $.Elements)} count={buff.elementTags.length} reset={() => onChange({ ...buff, elementTags: [] })} />
              <Elements value={buff.elementTags} onChange={(elementTags) => onChange({ ...buff, elementTags })} />
            </div>
          </>
        )
        : <Text size='sm' c='dimmed'>{t(($) => $.WholeAction, { stat: statLabel(buff.statKey) })}</Text>}
    </Stack>
  )
}
