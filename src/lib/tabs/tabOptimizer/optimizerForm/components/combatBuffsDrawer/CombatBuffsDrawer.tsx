import {
  ActionIcon,
  Button,
  Checkbox,
  Drawer,
  Group,
  Popover,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import {
  useDisclosure,
  useMediaQuery,
} from '@mantine/hooks'
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconCirclePlus,
  IconClipboard,
  IconFolderPlus,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react'
import {
  OpenCloseIDs,
  useOpenClose,
} from 'lib/hooks/useOpenClose'
import { Message } from 'lib/interactions/message'
import { useScrollLock } from 'lib/layout/scrollController'
import { useOptimizerRequestStore } from 'lib/stores/optimizerForm/useOptimizerRequestStore'
import { readBuffFromClipboard } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/clipboard'
import css from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/CombatBuffsDrawer.module.css'
import { EditPanel } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/EditPanel'
import { EffectLabel } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/EffectLabel'
import { EffectRows } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/EffectRows'
import {
  makeHit,
  makeStat,
  t,
  tCommon,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import {
  type Editor,
  useCombatBuffEditor,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/useCombatBuffEditor'
import { toggleElement } from 'lib/utils/arrayUtils'
import {
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { CombatBuffType } from 'types/form'

// Leave the edited row visible above the inline editor.
const INLINE_EDITOR_SCROLL_OFFSET = 48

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
  const { t: translate } = useTranslation('optimizerTab')
  const editor = useCombatBuffEditor()
  const [confirmingClear, clearPrompt] = useDisclosure()

  function paste() {
    void editor.paste(
      readBuffFromClipboard,
      () => Message.error(t(($) => $.InvalidClipboard)),
      () => Message.error(t(($) => $.ClipboardError)),
    )
  }
  const toolbar = (
    <Group gap={4} wrap='nowrap' mr={6}>
      <Text fw={600} flex={1}>{translate(($) => $.AdvancedOptions.CombatBuffsButtonTextNone)}</Text>
      <ActionIcon aria-label={t(($) => $.Undo)} title={t(($) => $.Undo)} disabled={!editor.undo} variant='subtle' onClick={editor.undo}>
        <IconArrowBackUp size={17} />
      </ActionIcon>
      <ActionIcon aria-label={t(($) => $.Redo)} title={t(($) => $.Redo)} disabled={!editor.redo} variant='subtle' onClick={editor.redo}>
        <IconArrowForwardUp size={17} />
      </ActionIcon>
      <ActionIcon aria-label={t(($) => $.Paste)} title={t(($) => $.Paste)} variant='subtle' onClick={paste}>
        <IconClipboard size={17} />
      </ActionIcon>
      <Popover opened={confirmingClear} onDismiss={clearPrompt.close} position='bottom-end' withArrow trapFocus returnFocus>
        <Popover.Target>
          <ActionIcon aria-label={t(($) => $.Clear)} title={t(($) => $.Clear)} disabled={!editor.items.length} variant='subtle' onClick={clearPrompt.toggle}>
            <IconTrash size={17} />
          </ActionIcon>
        </Popover.Target>
        <Popover.Dropdown p='xs'>
          <Group gap='xs'>
            <Button size='xs' variant='default' onClick={clearPrompt.close}>{tCommon(($) => $.Cancel)}</Button>
            <Button
              size='xs'
              color='red'
              onClick={() => {
                clearPrompt.close()
                editor.clear()
              }}
            >
              {translate(($) => $.SetFilters.Clear)}
            </Button>
          </Group>
        </Popover.Dropdown>
      </Popover>
    </Group>
  )
  return (
    <Drawer
      title={toolbar}
      position='right'
      onClose={close}
      opened
      size={1010}
      classNames={{ title: css.headerTitle, header: css.header, body: css.body, content: css.workspace, overlay: css.overlay }}
    >
      <Workspace editor={editor} />
    </Drawer>
  )
}

function Workspace({ editor }: { editor: Editor }) {
  // Allow 740px for both panes plus the drawer's 16px padding on each side.
  const split = useMediaQuery('(min-width: 772px)', undefined, { getInitialValueInEffect: false })
  const [grouping, setGrouping] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const editPanel = useRef<HTMLElement>(null)
  const { draft } = editor
  if (grouping && draft) setGrouping(false)
  const panel = draft ? <EditPanel key={draft.buff.id} editor={editor} ref={editPanel} /> : null
  const groupForm = grouping && !draft ? <GroupForm editor={editor} close={() => setGrouping(false)} /> : null
  useLayoutEffect(() => {
    const root = list.current
    if (!root || split) return
    if (grouping || (draft && !draft.editing && !draft.currentGroupId)) root.scrollTop = 0
    else if (editPanel.current) {
      root.scrollTop += editPanel.current.getBoundingClientRect().top - root.getBoundingClientRect().top - INLINE_EDITOR_SCROLL_OFFSET
    }
  }, [draft?.buff.id, draft?.currentGroupId, split, grouping])
  return (
    <div className={css.stage} data-split={split}>
      <div className={css.listPane}>
        <div className={css.actions}>
          <Button size='xs' leftSection={<IconPlus size={16} />} onClick={() => editor.start(makeStat())}>{t(($) => $.StatBonus)}</Button>
          <Button size='xs' variant='light' leftSection={<IconCirclePlus size={16} />} onClick={() => editor.start(makeHit())}>{t(($) => $.ExtraHit)}</Button>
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
        // Remount the inspector to reset its scroll position when switching effects.
        <div key={draft?.buff.id ?? 'group'} className={css.inspector}>
          {groupForm ?? panel}
        </div>
      )}
    </div>
  )
}

function GroupForm({ editor, close }: { editor: Editor, close: () => void }) {
  const [name, setName] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const available = editor.items.filter((item) => item.type !== CombatBuffType.Group)
  return (
    <form
      className={css.editor}
      onSubmit={(e) => {
        e.preventDefault()
        const selected = available.filter((item) => selectedIds.includes(item.id))
        editor.group(name.trim(), selected.map((item) => item.id))
        close()
      }}
    >
      <Stack gap='sm'>
        <TextInput size='sm' label={t(($) => $.GroupName)} autoFocus value={name} onChange={(e) => setName(e.currentTarget.value)} />
        {!!available.length && (
          <>
            <Text size='sm'>{t(($) => $.Include)}</Text>
            {available.map((b) => (
              <Checkbox
                key={b.id}
                size='xs'
                label={<EffectLabel buff={b} showAmount />}
                checked={selectedIds.includes(b.id)}
                onChange={() => setSelectedIds(toggleElement(selectedIds, b.id))}
              />
            ))}
          </>
        )}
        <Group justify='end' gap={8}>
          <Button size='xs' variant='default' onClick={close}>{tCommon(($) => $.Cancel)}</Button>
          <Button size='xs' type='submit' leftSection={<IconFolderPlus size={15} />}>{t(($) => $.Add)}</Button>
        </Group>
      </Stack>
    </form>
  )
}
