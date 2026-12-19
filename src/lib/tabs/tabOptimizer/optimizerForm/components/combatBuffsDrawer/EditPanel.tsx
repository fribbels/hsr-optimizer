import {
  ActionIcon,
  Button,
  Group,
  Select,
  Stack,
  Text,
} from '@mantine/core'
import {
  IconCheck,
  IconFolder,
  IconPlus,
  IconX,
} from '@tabler/icons-react'
import { validEffect } from 'lib/optimization/rotation/combatBuffFields'
import css from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/CombatBuffsDrawer.module.css'
import {
  groupLabel,
  t,
  tCommon,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import {
  HitEditor,
  HitPreview,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/HitEditor'
import { StatEditor } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/StatEditor'
import type { Editor } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/useCombatBuffEditor'
import type { Ref } from 'react'
import { CombatBuffType } from 'types/form'

const UNGROUPED = 'none'

export function EditPanel({ editor, ref }: { editor: Editor, ref: Ref<HTMLElement> }) {
  const draft = editor.draft
  if (!draft) return null
  const { buff, editing, targetGroupId } = draft
  const stat = buff.type === CombatBuffType.StatBuff
  const label = stat ? t(($) => $.StatBonus) : t(($) => $.ExtraHit)
  const submitLabel = editing ? tCommon(($) => $.Save) : t(($) => $.Add)
  const valid = validEffect(buff)
  return (
    <section ref={ref} aria-label={label} className={css.editor}>
      <Group justify='space-between' wrap='nowrap' gap={8} mb={12}>
        <Text fw={600} size='md' flex={1}>{label}</Text>
        {!!editor.groups.length && (
          <Select
            aria-label={t(($) => $.Group)}
            leftSection={<IconFolder size={15} />}
            w='44%'
            size='xs'
            value={targetGroupId ?? UNGROUPED}
            allowDeselect={false}
            comboboxProps={{ keepMounted: false }}
            data={[{ value: UNGROUPED, label: t(($) => $.Ungrouped) }, ...editor.groups.map((group) => ({ value: group.id, label: groupLabel(group) }))]}
            onChange={(v) => editor.chooseGroup(v && v !== UNGROUPED ? v : undefined)}
          />
        )}
        <ActionIcon aria-label={tCommon(($) => $.Cancel)} variant='subtle' color='gray' onClick={editor.cancel}>
          <IconX size={16} />
        </ActionIcon>
      </Group>
      <Stack gap={14}>
        {stat ? <StatEditor buff={buff} onChange={editor.updateDraft} /> : <HitEditor buff={buff} onChange={editor.updateDraft} />}
        {stat && !valid && (
          <Text size='xs' c='orange'>
            {buff.statKey === 'DMG_RED' && buff.value > 0 ? t(($) => $.ReductionLimit) : t(($) => $.Nonzero)}
          </Text>
        )}
      </Stack>
      <Group className={css.footer} gap={8} justify='flex-end'>
        {!stat && <HitPreview buff={buff} />}
        <Button size='xs' variant='default' onClick={editor.cancel}>{tCommon(($) => $.Cancel)}</Button>
        <Button size='xs' disabled={!valid} leftSection={editing ? <IconCheck size={15} /> : <IconPlus size={15} />} onClick={editor.commit}>
          {submitLabel}
        </Button>
      </Group>
    </section>
  )
}
