import {
  ActionIcon,
  Button,
  Checkbox,
  Drawer,
  Group,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { useElementSize } from '@mantine/hooks'
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconBolt,
  IconClipboard,
  IconFolderPlus,
  IconTrash,
  IconTrendingUp,
} from '@tabler/icons-react'
import {
  OpenCloseIDs,
  useOpenClose,
} from 'lib/hooks/useOpenClose'
import { Message } from 'lib/interactions/message'
import { useScrollLock } from 'lib/layout/scrollController'
import { useOptimizerRequestStore } from 'lib/stores/optimizerForm/useOptimizerRequestStore'
import { readBuffFromClipboard } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/clipboard'
import {
  countCombatBuffs,
  flatten,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/combatBuffList'
import css from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/CombatBuffsDrawer.module.css'
import { EditPanel } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/EditPanel'
import { EffectRows } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/EffectRows'
import {
  amount,
  detail,
  makeHit,
  makeStat,
  t,
  title,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import {
  type Editor,
  useCombatBuffEditor,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/useCombatBuffEditor'
import {
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { CombatBuffType } from 'types/form'

export function CombatBuffsDrawer() {
  const { close, isOpen } = useOpenClose(OpenCloseIDs.COMBAT_BUFFS_DRAWER)
  return isOpen ? <ActiveDrawer close={close} /> : null
}
function ActiveDrawer({ close }: { close: () => void }) {
  useScrollLock(true)
  const character = useOptimizerRequestStore((s) => s.characterId)
  return <DrawerContent key={character} close={close} />
}
function DrawerContent({ close }: { close: () => void }) {
  const { t: translate } = useTranslation('optimizerTab', { keyPrefix: 'CombatBuffs' })
  const editor = useCombatBuffEditor()
  function paste() {
    void editor.paste(
      readBuffFromClipboard,
      () => Message.error(t(($) => $.InvalidClipboard)),
      () => Message.error(t(($) => $.ClipboardError)),
    )
  }
  const toolbar = (
    <Group gap={4} wrap='nowrap' mr={6}>
      <Text fw={600} flex={1}>{translate(($) => $.Title)}</Text>
      <ActionIcon aria-label={t(($) => $.Undo)} title={t(($) => $.Undo)} disabled={!editor.undo} variant='subtle' onClick={editor.undo}>
        <IconArrowBackUp size={17} />
      </ActionIcon>
      <ActionIcon aria-label={t(($) => $.Redo)} title={t(($) => $.Redo)} disabled={!editor.redo} variant='subtle' onClick={editor.redo}>
        <IconArrowForwardUp size={17} />
      </ActionIcon>
      <ActionIcon aria-label={t(($) => $.Paste)} title={t(($) => $.Paste)} variant='subtle' onClick={paste}>
        <IconClipboard size={17} />
      </ActionIcon>
      <ActionIcon aria-label={t(($) => $.Clear)} title={t(($) => $.Clear)} disabled={!editor.items.length} variant='subtle' onClick={editor.clear}>
        <IconTrash size={17} />
      </ActionIcon>
    </Group>
  )
  return (
    <Drawer
      title={toolbar}
      position='right'
      onClose={close}
      opened
      size={1010}
      classNames={{ title: css.headerTitle, header: css.header, body: css.body, content: css.workspace }}
    >
      <Workspace editor={editor} />
    </Drawer>
  )
}
function Workspace({ editor }: { editor: Editor }) {
  const { ref, width } = useElementSize()
  const [grouping, setGrouping] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const { draft, items } = editor
  if (grouping && draft) setGrouping(false)
  const split = width >= 740
  const panel = draft ? <EditPanel key={draft.buff.id} editor={editor} /> : null
  const groupForm = grouping && !draft ? <GroupForm editor={editor} close={() => setGrouping(false)} /> : null
  const enabled = flatten(items.filter((i) => !i.disabled)).filter((i) => !i.disabled).length
  const total = countCombatBuffs(items)
  useLayoutEffect(() => {
    const root = list.current
    if (!root || split) return
    if (grouping || (draft && !draft.editing && !draft.currentGroupId)) root.scrollTop = 0
    else if (draft) {
      const panel = root.querySelector('section[aria-label]')
      if (panel) root.scrollTop += panel.getBoundingClientRect().top - root.getBoundingClientRect().top - 48
    }
  }, [draft?.buff.id, draft?.currentGroupId, split, grouping])
  return (
    <div className={css.stage} ref={ref} data-split={split}>
      <div className={css.listPane}>
        <Group justify='flex-end' mb={8}>
          <Text c='dimmed' size='xs'>{t(($) => $.Enabled, { enabled, total })}</Text>
        </Group>
        <div className={css.actions}>
          <Button size='xs' leftSection={<IconTrendingUp size={15} />} onClick={() => editor.start(makeStat())}>{t(($) => $.StatBonus)}</Button>
          <Button size='xs' variant='light' leftSection={<IconBolt size={15} />} onClick={() => editor.start(makeHit())}>{t(($) => $.ExtraHit)}</Button>
          <Button
            size='xs'
            variant='default'
            leftSection={<IconFolderPlus size={15} />}
            onClick={() => {
              editor.cancel()
              setGrouping(!grouping)
            }}
          >
            {t(($) => $.Group)}
          </Button>
        </div>
        <div ref={list} className={css.listBody}>
          {!split && groupForm}
          <EffectRows editor={editor} inline={split ? null : panel} />
        </div>
      </div>
      {split && (
        <div key={draft?.buff.id ?? 'empty'} className={css.inspector}>
          {groupForm ?? panel ?? (
            <Stack gap={9} p={28}>
              <Text fw={600}>{t(($) => $.ChooseEffect)}</Text>
              <Text size='sm' c='dimmed'>{t(($) => $.Hint)}</Text>
            </Stack>
          )}
        </div>
      )}
    </div>
  )
}
function GroupForm({ editor, close }: { editor: Editor, close: () => void }) {
  const [name, rename] = useState('')
  const [ids, select] = useState<string[]>([])
  const available = editor.items.filter((item) => item.type !== CombatBuffType.Group)
  return (
    <form
      className={css.editor}
      onSubmit={(e) => {
        e.preventDefault()
        const selected = available.filter((item) => ids.includes(item.id))
        editor.group(name.trim(), selected.map((item) => item.id))
        close()
      }}
    >
      <Stack gap='sm'>
        <TextInput size='sm' label={t(($) => $.GroupName)} autoFocus value={name} onChange={(e) => rename(e.currentTarget.value)} />
        {!!available.length && (
          <>
            <Text size='sm'>{t(($) => $.Include)}</Text>
            {available.map((b) => (
              <Checkbox
                key={b.id}
                size='xs'
                label={title(b) + ' ' + amount(b) + ' · ' + detail(b)}
                checked={ids.includes(b.id)}
                onChange={() =>
                  select(
                    ids.includes(b.id)
                      ? ids.filter((id) => id !== b.id)
                      : [...ids, b.id],
                  )}
              />
            ))}
          </>
        )}
        <Group justify='end' gap={8}>
          <Button size='xs' variant='default' onClick={close}>{t(($) => $.Cancel)}</Button>
          <Button size='xs' type='submit'>{t(($) => $.CreateGroup)}</Button>
        </Group>
      </Stack>
    </form>
  )
}
