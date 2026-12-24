import {
  DndContext,
  DragOverlay,
  pointerWithin,
  useDraggable,
  useDroppable,
} from '@dnd-kit/core'
import {
  restrictToWindowEdges,
  snapCenterToCursor,
} from '@dnd-kit/modifiers'
import {
  ActionIcon,
  Checkbox,
  Menu,
  Portal,
  UnstyledButton,
} from '@mantine/core'
import { useTimeout } from '@mantine/hooks'
import {
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconCirclePlus,
  IconCopy,
  IconCopyPlus,
  IconDots,
  IconFolder,
  IconFolderMinus,
  IconFolderOpen,
  IconFolderPlus,
  IconFolderSymlink,
  IconGripVertical,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react'
import { Message } from 'lib/interactions/message'
import { validEffect } from 'lib/optimization/rotation/combatBuffFields'
import { writeBuffToClipboard } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/clipboard'
import {
  type Destination,
  isGroup,
  locateItem,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/combatBuffList'
import { EffectLabel } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/EffectLabel'
import css from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/EffectRows.module.css'
import {
  amountField,
  buffTitle,
  groupLabel,
  makeHit,
  makeStat,
  t,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import type { Editor } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/useCombatBuffEditor'
import {
  POINTER_DRAG_ACCESSIBILITY,
  usePointerDragSensors,
} from 'lib/tabs/tabTeamShowcase/pointerDragSensors'
import {
  type MouseEvent,
  type TouchEvent,
  useState,
} from 'react'
import type {
  CombatBuff,
  CombatBuffGroup,
  CombatBuffItem,
} from 'types/form'

type RowProps = { editor: Editor, draggingGroup: boolean }

function useDropTarget(id: string, data: Destination, disabled = false) {
  return useDroppable({ id, data, disabled })
}

function useRowDrag(id: string) {
  const { setNodeRef, isDragging, listeners } = useDraggable({ id })
  function start(event: MouseEvent | TouchEvent) {
    const target = event.target
    if (!(target instanceof Element) || !event.currentTarget.contains(target)) return
    if (target.closest('input, label, button:not([data-drag-surface])')) return
    if (event.type === 'touchstart') listeners?.onTouchStart(event)
    else listeners?.onMouseDown(event)
  }
  return { setNodeRef, isDragging, listeners: { onMouseDown: start, onTouchStart: start } }
}

export function EffectRows({ editor }: { editor: Editor }) {
  const sensors = usePointerDragSensors()
  const [dragging, setDragging] = useState<CombatBuffItem | null>(null)
  const { items } = editor
  const rowProps = { editor, draggingGroup: !!dragging && isGroup(dragging) }
  return (
    <DndContext
      sensors={sensors}
      accessibility={POINTER_DRAG_ACCESSIBILITY}
      collisionDetection={pointerWithin}
      onDragStart={({ active }) => setDragging(locateItem(items, String(active.id))?.item ?? null)}
      onDragCancel={() => setDragging(null)}
      onDragEnd={({ active, over }) => {
        setDragging(null)
        const destination: Destination | undefined = over?.data.current
        if (destination) editor.move(String(active.id), destination)
      }}
    >
      <div className={css.list}>
        {items.map((item, index) =>
          isGroup(item)
            ? <GroupRow {...rowProps} key={item.id} group={item} />
            : <EffectRow {...rowProps} key={item.id} buff={item} nextId={items[index + 1]?.id} />
        )}
        {dragging && <UngroupedDropZone />}
      </div>
      <Portal>
        <DragOverlay
          dropAnimation={null}
          modifiers={[snapCenterToCursor, restrictToWindowEdges]}
          style={{ width: 'max-content', maxWidth: 'min(260px, 85vw)', height: 'auto', pointerEvents: 'none' }}
        >
          {dragging && <div className={css.preview}>{isGroup(dragging) ? groupLabel(dragging) : <EffectLabel buff={dragging} showAmount />}</div>}
        </DragOverlay>
      </Portal>
    </DndContext>
  )
}

function UngroupedDropZone() {
  const { setNodeRef, isOver } = useDropTarget('end-root', {})
  const label = t(($) => $.Ungrouped)
  return (
    <div ref={setNodeRef} className={css.end} data-over={isOver} role='img' aria-label={label} title={label}>
      <IconFolderMinus size={19} />
    </div>
  )
}

function GroupRow({ group, ...rowProps }: RowProps & { group: CombatBuffGroup }) {
  const { editor, draggingGroup } = rowProps
  const [expanded, setExpanded] = useState(true)
  const [renaming, setRenaming] = useState(false)
  const name = groupLabel(group)
  const drag = useRowDrag(group.id)
  const before = useDropTarget('before-' + group.id, { beforeId: group.id })
  const into = useDropTarget(group.id, { groupId: group.id }, draggingGroup)
  function add(buff: CombatBuff) {
    setExpanded(true)
    editor.start(buff, group.id)
  }
  return (
    <div data-inserting={before.isOver && !drag.isDragging ? 'before' : undefined} data-inside={into.isOver}>
      <div ref={drag.setNodeRef} {...drag.listeners} className={css.header} data-muted={group.disabled || drag.isDragging}>
        <div className={css.dropTop} ref={before.setNodeRef} data-full={draggingGroup} />
        <div className={css.dropBottom} ref={into.setNodeRef} />
        <span className={css.grip}>
          <IconGripVertical size={15} />
        </span>
        <Checkbox size='xs' aria-label={name} checked={!group.disabled} onChange={() => editor.toggle(group.id)} />
        <ActionIcon
          variant='subtle'
          size='sm'
          color='gray'
          aria-expanded={expanded}
          aria-label={name}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <IconFolderOpen size={17} /> : <IconFolder size={17} />}
        </ActionIcon>
        {renaming
          ? (
            <input
              data-mantine-stop-propagation
              autoFocus
              className={css.name}
              defaultValue={group.name}
              aria-label={t(($) => $.Group)}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => commitOnKey(e, group.name)}
              onBlur={(e) => {
                setRenaming(false)
                const value = e.currentTarget.value.trim()
                if (value && value !== group.name) editor.rename(group.id, value)
              }}
            />
          )
          : <UnstyledButton data-drag-surface className={css.name} title={name} onClick={() => setRenaming(true)}>{name}</UnstyledButton>}
        <Menu position='bottom-end' keepMounted={false}>
          <Menu.Target>
            <ActionIcon variant='light' size='sm' aria-label={t(($) => $.AddTo, { name })}>
              <IconPlus size={15} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item leftSection={<IconPlus size={16} />} onClick={() => add(makeStat())}>{t(($) => $.StatBonus)}</Menu.Item>
            <Menu.Item leftSection={<IconCirclePlus size={16} />} onClick={() => add(makeHit())}>{t(($) => $.ExtraHit)}</Menu.Item>
          </Menu.Dropdown>
        </Menu>
        <RowMenu item={group} label={name} editor={editor} />
      </div>
      {expanded && (
        <div className={css.members}>
          {group.buffs.map((buff, index) => <EffectRow {...rowProps} key={buff.id} buff={buff} parent={group} nextId={group.buffs[index + 1]?.id} />)}
        </div>
      )}
    </div>
  )
}

function commitOnKey(e: React.KeyboardEvent<HTMLInputElement>, original: string) {
  if (e.key === 'Escape') {
    e.stopPropagation()
    e.currentTarget.value = original
  }
  if (e.key === 'Escape' || e.key === 'Enter') {
    e.preventDefault()
    e.currentTarget.blur()
  }
}

type EffectRowProps = RowProps & { buff: CombatBuff, parent?: CombatBuffGroup, nextId?: string }

function EffectRow({ editor, buff, parent, nextId, draggingGroup }: EffectRowProps) {
  const drag = useRowDrag(buff.id)
  const wouldNestGroup = draggingGroup && !!parent
  const before = useDropTarget('before-' + buff.id, { groupId: parent?.id, beforeId: buff.id }, wouldNestGroup)
  // Dropping after the last row appends to the same list when nextId is undefined.
  const after = useDropTarget('after-' + buff.id, { groupId: parent?.id, beforeId: nextId }, wouldNestGroup)
  const insertion = before.isOver ? 'before' : after.isOver ? 'after' : undefined
  const editing = editor.draft?.editing && editor.draft.buff.id === buff.id
  const { value, unit, update } = amountField(buff)
  const label = buffTitle(buff)
  return (
    <div
      ref={drag.setNodeRef}
      {...drag.listeners}
      className={css.row}
      data-inserting={drag.isDragging ? undefined : insertion}
      data-editing={editing}
      data-muted={parent?.disabled || buff.disabled || drag.isDragging}
    >
      <div className={css.dropTop} ref={before.setNodeRef} />
      <div className={css.dropBottom} ref={after.setNodeRef} />
      <span className={css.grip}>
        <IconGripVertical size={15} />
      </span>
      <Checkbox size='xs' checked={!buff.disabled} aria-label={label} onChange={() => editor.toggle(buff.id)} />
      <UnstyledButton data-drag-surface className={css.description} onClick={() => editor.edit(buff)}>
        <EffectLabel buff={buff} />
      </UnstyledButton>
      <label className={css.value}>
        <input
          // Recreate the uncontrolled input when undo, redo or panel edits change its value.
          key={value}
          data-mantine-stop-propagation
          aria-label={t(($) => $.Amount) + ' · ' + label}
          defaultValue={value}
          inputMode='decimal'
          disabled={editing}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => commitOnKey(e, String(value))}
          onBlur={(e) => {
            const next = Number(e.currentTarget.value.trim().replace(/%$/, '').replace(',', '.'))
            const updated = update(next)
            const valid = validEffect(updated)
            e.currentTarget.value = String(valid ? next : value)
            if (valid && next !== value) editor.replaceBuff(updated)
          }}
        />
        {unit}
      </label>
      <RowMenu editor={editor} item={buff} label={label} parent={parent} />
    </div>
  )
}

function RowMenu({ editor, item, label, parent }: { editor: Editor, item: CombatBuffItem, label: string, parent?: CombatBuffGroup }) {
  const [moving, setMoving] = useState(false)
  const [copied, setCopied] = useState(false)
  const resetCopied = useTimeout(() => setCopied(false), 1500)

  async function copy() {
    try {
      await writeBuffToClipboard(item)
      setCopied(true)
      resetCopied.clear()
      resetCopied.start()
    } catch {
      setCopied(false)
      Message.error(t(($) => $.ClipboardError))
    }
  }

  const group = isGroup(item)
  const newGroup = !group && <Menu.Item leftSection={<IconFolderPlus size={14} />} onClick={() => editor.groupEffect(item)}>{t(($) => $.NewGroup)}</Menu.Item>
  return (
    <Menu position='bottom-end' keepMounted={false} width={184} onClose={() => setMoving(false)}>
      <Menu.Target>
        <ActionIcon size='sm' variant='subtle' color='gray' aria-label={label} aria-haspopup='menu'>
          {copied ? <IconCheck size={17} color='var(--mantine-color-green-5)' /> : <IconDots size={17} />}
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown mah='60dvh' style={{ overflowY: 'auto' }}>
        <Menu.Item leftSection={<IconCopyPlus size={14} />} onClick={() => editor.duplicate(item, parent?.id)}>
          {t(($) => $.Duplicate)}
        </Menu.Item>
        <Menu.Item leftSection={<IconCopy size={14} />} onClick={() => void copy()}>{t(($) => $.Copy)}</Menu.Item>
        {group && <Menu.Item leftSection={<IconFolderMinus size={14} />} onClick={() => editor.ungroup(item.id)}>{t(($) => $.Ungroup)}</Menu.Item>}
        {!editor.groups.length && newGroup}
        {!group && editor.groups.length > 0 && (
          <Menu.Item
            leftSection={<IconFolderSymlink size={14} />}
            rightSection={moving ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
            closeMenuOnClick={false}
            aria-expanded={moving}
            onClick={() => setMoving(!moving)}
          >
            {t(($) => $.MoveTo)}
          </Menu.Item>
        )}
        {moving && (
          <div className={css.destinations}>
            {newGroup}
            {parent && (
              <Menu.Item leftSection={<IconFolderMinus size={14} />} onClick={() => editor.move(item.id, {})}>
                {t(($) => $.Ungrouped)}
              </Menu.Item>
            )}
            {editor.groups.filter((g) => g.id !== parent?.id).map((g) => (
              <Menu.Item
                key={g.id}
                leftSection={<IconFolder size={14} />}
                onClick={() => editor.move(item.id, { groupId: g.id })}
              >
                {groupLabel(g)}
              </Menu.Item>
            ))}
          </div>
        )}
        <Menu.Divider />
        <Menu.Item color='red' leftSection={<IconTrash size={14} />} onClick={() => editor.remove(item.id)}>
          {group ? t(($) => $.DeleteGroup) : t(($) => $.Delete)}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}
