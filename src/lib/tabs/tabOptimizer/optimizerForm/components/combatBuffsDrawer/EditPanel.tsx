import {
  ActionIcon,
  Button,
  Group,
  Select,
  Stack,
  Text,
} from '@mantine/core'
import { IconX } from '@tabler/icons-react'
import css from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/CombatBuffsDrawer.module.css'
import {
  t,
  validEffect,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import {
  HitEditor,
  HitPreview,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/HitEditor'
import { StatEditor } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/StatEditor'
import type { Editor } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/useCombatBuffEditor'
import { CombatBuffType } from 'types/form'

export function EditPanel({ editor }: { editor: Editor }) {
  const draft = editor.draft
  if (!draft) return null
  const { buff, editing, targetGroupId } = draft
  const stat = buff.type === CombatBuffType.StatBuff
  let label: string
  let submitLabel: string
  if (editing) {
    label = stat ? t(($) => $.EditStat) : t(($) => $.EditHit)
    submitLabel = t(($) => $.Save)
  } else if (stat) {
    label = t(($) => $.NewStat)
    submitLabel = t(($) => $.AddBonus)
  } else {
    label = t(($) => $.NewHit)
    submitLabel = t(($) => $.AddHit)
  }
  const valid = validEffect(buff)
  return (
    <section aria-label={label} className={css.editor}>
      <Group justify='space-between' wrap='nowrap' gap={8} mb={12}>
        <Text fw={600} size='md' flex={1}>{label}</Text>
        {!!editor.groups.length && (
          <Select
            aria-label={t(($) => $.Group)}
            w='44%'
            size='xs'
            value={targetGroupId ?? 'none'}
            allowDeselect={false}
            comboboxProps={{ keepMounted: false }}
            data={[{ value: 'none', label: t(($) => $.Ungrouped) }, ...editor.groups.map((g) => ({ value: g.id, label: g.name || t(($) => $.Untitled) }))]}
            onChange={(v) => editor.chooseGroup(v && v !== 'none' ? v : undefined)}
          />
        )}
        <ActionIcon aria-label={t(($) => $.Cancel)} variant='subtle' color='gray' onClick={editor.cancel}>
          <IconX size={16} />
        </ActionIcon>
      </Group>
      <Stack gap={14}>
        {stat ? <StatEditor buff={buff} onChange={editor.updateDraft} /> : <HitEditor buff={buff} onChange={editor.updateDraft} />}
        {stat && !valid && <Text size='xs' c='orange'>{t(($) => $.Nonzero)}</Text>}
      </Stack>
      <Group className={css.footer} gap={8} justify='flex-end'>
        {!stat && <HitPreview buff={buff} />}
        <Button size='xs' variant='default' onClick={editor.cancel}>{t(($) => $.Cancel)}</Button>
        <Button size='xs' disabled={!valid} onClick={editor.commit}>{submitLabel}</Button>
      </Group>
    </section>
  )
}
