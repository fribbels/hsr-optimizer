import {
  DndContext,
  DragOverlay,
  pointerWithin,
  useDraggable,
  useDroppable,
} from '@dnd-kit/core'
import {
  ActionIcon,
  Checkbox,
  Menu,
  Select,
  Text,
  UnstyledButton,
} from '@mantine/core'
import {
  IconBolt,
  IconChevronDown,
  IconChevronRight,
  IconCopy,
  IconDots,
  IconFolders,
  IconGripVertical,
  IconPlus,
  IconTrash,
  IconTrendingUp,
} from '@tabler/icons-react'
import { Message } from 'lib/interactions/message'
import { writeBuffToClipboard } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/clipboard'
import {
  type Destination,
  isGroup,
  locateItem,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/combatBuffList'
import css from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/EffectRows.module.css'
import {
  amount,
  amountField,
  detail,
  makeHit,
  makeStat,
  t,
  title,
  validEffect,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import type { Editor } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/useCombatBuffEditor'
import {
  POINTER_DRAG_ACCESSIBILITY,
  usePointerDragSensors,
} from 'lib/tabs/tabTeamShowcase/pointerDragSensors'
import {
  type ReactNode,
  useState,
} from 'react'
import type {
  CombatBuff,
  CombatBuffGroup,
  CombatBuffItem,
} from 'types/form'

type Props = { editor: Editor, inline?: ReactNode }
type Context = Props & { dragging: CombatBuffItem | null }

function useDropTarget(id: string, data: Destination, disabled = false) {
  return useDroppable({ id, data, disabled })
}

export function EffectRows({ editor, inline }: Props) {
  const sensors = usePointerDragSensors()
  const [dragging, setDragging] = useState<CombatBuffItem | null>(null)
  const { draft, items } = editor
  const creating = draft && !draft.editing
  const context = { editor, inline, dragging }
  return (
    <DndContext
      sensors={sensors}
      accessibility={POINTER_DRAG_ACCESSIBILITY}
      collisionDetection={pointerWithin}
      onDragStart={({ active }) => setDragging(locateItem(items, String(active.id))?.item ?? null)}
      onDragCancel={() => setDragging(null)}
      onDragEnd={({ active, over }) => {
        setDragging(null)
        if (!over) return
        const destination: Destination | undefined = over.data.current
        if (destination) editor.move(String(active.id), destination)
      }}
    >
      <div className={css.list}>
        {creating && !draft.currentGroupId && inline}
        {items.map((item) => isGroup(item) ? <Branch {...context} key={item.id} group={item} /> : <Leaf {...context} key={item.id} buff={item} />)}
        {dragging && <End />}
        {!items.length && !(inline && creating) && <Text size='sm' ta='center' py='sm' c='dimmed'>{t(($) => $.Empty)}</Text>}
      </div>
      <DragOverlay dropAnimation={null}>
        {dragging && <div className={css.preview}>{isGroup(dragging) ? dragging.name : title(dragging) + ' · ' + amount(dragging)}</div>}
      </DragOverlay>
    </DndContext>
  )
}
function End({ groupId }: { groupId?: string }) {
  const { setNodeRef, isOver } = useDropTarget('end-' + (groupId ?? 'root'), { groupId })
  return <div ref={setNodeRef} className={css.end} data-over={isOver}>{groupId ? t(($) => $.AddTo, { name: t(($) => $.Group) }) : t(($) => $.MoveOut)}</div>
}
function Branch({ group, ...context }: Context & { group: CombatBuffGroup }) {
  const { editor, dragging, inline } = context
  const [open, setOpen] = useState(true)
  const name = group.name || t(($) => $.Untitled)
  const count = group.buffs.filter((b) => !b.disabled).length
  const drag = useDraggable({ id: group.id })
  const leafDrag = !!dragging && !isGroup(dragging)
  const before = useDropTarget('before-' + group.id, { beforeId: group.id })
  const into = useDropTarget(group.id, { groupId: group.id }, !leafDrag)
  const draft = editor.draft
  const adding = draft && !draft.editing && draft.currentGroupId === group.id
  const showEditor = !!inline && draft?.currentGroupId === group.id
  const expanded = open || showEditor
  function add(buff: CombatBuff) {
    setOpen(true)
    editor.start(buff, group.id)
  }
  return (
    <div data-inserting={before.isOver && !drag.isDragging} data-inside={into.isOver}>
      <div ref={drag.setNodeRef} className={css.header} data-muted={drag.isDragging}>
        <div className={css.before} ref={before.setNodeRef} data-partial={leafDrag} />
        <div className={css.into} ref={into.setNodeRef} />
        <span className={css.grip} {...drag.listeners}>
          <IconGripVertical size={15} />
        </span>
        <Checkbox size='xs' aria-label={name} checked={!group.disabled} onChange={() => editor.toggle(group.id)} />
        <ActionIcon
          variant='subtle'
          size='sm'
          color='gray'
          aria-expanded={expanded}
          aria-label={name}
          onClick={() => {
            if (showEditor) editor.cancel()
            setOpen(!expanded)
          }}
        >
          {expanded ? <IconChevronDown size={16} /> : <IconChevronRight size={16} />}
        </ActionIcon>
        <input
          className={css.name}
          key={group.name}
          defaultValue={group.name}
          placeholder={name}
          aria-label={t(($) => $.GroupName)}
          title={name}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => commitOnKey(e, group.name)}
          onBlur={(e) => {
            const value = e.currentTarget.value.trim()
            if (value && value !== group.name) editor.rename(group.id, value)
            e.currentTarget.value = value || group.name
          }}
        />
        <Text c='dimmed' size='xs'>{group.disabled ? t(($) => $.Disabled) : count + '/' + group.buffs.length}</Text>
        <Menu position='bottom-end' keepMounted={false}>
          <Menu.Target>
            <ActionIcon variant='light' size='sm' aria-label={t(($) => $.AddTo, { name })}>
              <IconPlus size={15} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item leftSection={<IconTrendingUp size={15} />} onClick={() => add(makeStat())}>{t(($) => $.StatBonus)}</Menu.Item>
            <Menu.Item leftSection={<IconBolt size={15} />} onClick={() => add(makeHit())}>{t(($) => $.AddHit)}</Menu.Item>
          </Menu.Dropdown>
        </Menu>
        <Actions item={group} editor={editor} />
      </div>
      {expanded && (
        <div className={css.members}>
          {adding && inline}
          {group.buffs.map((buff) => <Leaf {...context} key={buff.id} buff={buff} parent={group} />)}
          {leafDrag ? <End groupId={group.id} /> : !group.buffs.length && !adding && <Text size='xs' py={6} px={10} c='dimmed'>{t(($) => $.EmptyGroup)}</Text>}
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
function Leaf({ editor, buff, parent, inline, dragging }: Context & { buff: CombatBuff, parent?: CombatBuffGroup }) {
  const drag = useDraggable({ id: buff.id })
  const wouldNestGroup = !!(parent && dragging && isGroup(dragging))
  const drop = useDropTarget(buff.id, { groupId: parent?.id, beforeId: buff.id }, wouldNestGroup)
  const editing = editor.draft?.editing && editor.draft.buff.id === buff.id
  const { value, extra, unit, update } = amountField(buff)
  const label = title(buff)
  return (
    <>
      <div ref={drop.setNodeRef} data-inserting={drop.isOver && !drag.isDragging}>
        <div ref={drag.setNodeRef} className={css.row} data-editing={editing} data-muted={parent?.disabled || buff.disabled || drag.isDragging}>
          <span className={css.grip} {...drag.listeners}>
            <IconGripVertical size={15} />
          </span>
          <Checkbox size='xs' checked={!buff.disabled} aria-label={label} onChange={() => editor.toggle(buff.id)} />
          <UnstyledButton className={css.description} onClick={() => editor.edit(buff)}>
            <span>{label}{extra && ' · ' + extra}</span>
            <span className={css.detail}>{detail(buff)}</span>
          </UnstyledButton>
          <label className={css.value}>
            <input
              key={value}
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
          <Actions editor={editor} item={buff} parent={parent} />
        </div>
      </div>
      {editing && inline}
    </>
  )
}
async function copy(item: CombatBuffItem) {
  try {
    await writeBuffToClipboard(item)
    Message.success(t(($) => $.Copied))
  } catch {
    Message.error(t(($) => $.ClipboardError))
  }
}
const UNGROUPED = 'ungrouped'
const NEW_GROUP = 'new-group'
function Actions({ editor, item, parent }: { editor: Editor, item: CombatBuffItem, parent?: CombatBuffGroup }) {
  const [opened, setOpened] = useState(false)
  const group = isGroup(item)
  const name = group ? item.name : title(item)
  const hasGroups = editor.groups.length > 0
  return (
    <Menu position='bottom-end' keepMounted={false} width={196} opened={opened} onChange={setOpened}>
      <Menu.Target>
        <ActionIcon size='sm' variant='subtle' color='gray' aria-label={name} aria-haspopup='menu'>
          <IconDots size={17} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<IconFolders size={14} />} onClick={() => editor.duplicate(item)}>{t(($) => $.Duplicate)}</Menu.Item>
        <Menu.Item leftSection={<IconCopy size={14} />} onClick={() => void copy(item)}>{t(($) => $.Copy)}</Menu.Item>
        {group && <Menu.Item onClick={() => editor.ungroup(item.id)}>{t(($) => $.Ungroup)}</Menu.Item>}
        {!group && !hasGroups && <Menu.Item leftSection={<IconPlus size={14} />} onClick={() => editor.group('', [item.id])}>{t(($) => $.NewGroup)}</Menu.Item>}
        {!group && hasGroups && (
          <Select
            size='xs'
            mx={6}
            my={4}
            aria-label={t(($) => $.MoveTo)}
            placeholder={t(($) => $.MoveTo)}
            value={null}
            comboboxProps={{ withinPortal: false, keepMounted: false }}
            maxDropdownHeight={200}
            data={[
              { value: NEW_GROUP, label: '+ ' + t(($) => $.NewGroup) },
              ...(parent
                ? [{ value: UNGROUPED, label: t(($) => $.Ungrouped) }]
                : []),
              ...editor.groups.filter((g) => g.id !== parent?.id).map((g) => ({
                value: g.id,
                label: g.name || t(($) => $.Untitled),
              })),
            ]}
            onChange={(id) => {
              if (!id) return
              setOpened(false)
              if (id === NEW_GROUP) editor.group('', [item.id])
              else editor.move(item.id, { groupId: id === UNGROUPED ? undefined : id })
            }}
          />
        )}
        <Menu.Divider />
        <Menu.Item color='red' leftSection={<IconTrash size={14} />} onClick={() => editor.remove(item.id)}>
          {group ? t(($) => $.DeleteGroup) : t(($) => $.Delete)}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}
