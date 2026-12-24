import { Message } from 'lib/interactions/message'
import { validEffect } from 'lib/optimization/rotation/combatBuffFields'
import { AbilityKind } from 'lib/optimization/rotation/turnAbilityConfig'
import { useOptimizerRequestStore } from 'lib/stores/optimizerForm/useOptimizerRequestStore'
import { readBuffFromClipboard } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/clipboard'
import {
  type Destination,
  insertItem,
  isGroup,
  locateItem,
  moveItem,
  removeItem,
  replaceItem,
  ungroupItems,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/combatBuffList'
import {
  characterAbilities,
  t,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import { commitCombatBuffs } from 'lib/tabs/tabOptimizer/optimizerForm/optimizerFormActions'
import { uuid } from 'lib/utils/miscUtils'
import {
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import {
  type CombatBuff,
  type CombatBuffGroup,
  type CombatBuffItem,
  CombatBuffType,
} from 'types/form'
import { shallow } from 'zustand/shallow'

type Draft = {
  buff: CombatBuff,
  editing: boolean,
  currentGroupId?: string,
  targetGroupId?: string,
}

type History = {
  past: CombatBuffItem[][],
  present: CombatBuffItem[],
  future: CombatBuffItem[][],
}

const HISTORY_LIMIT = 50

export type Editor = ReturnType<typeof useCombatBuffEditor>

export function useCombatBuffEditor() {
  const items = useOptimizerRequestStore((s) => s.combatBuffs)
  const groups = items.filter(isGroup)

  const [draft, setDraft] = useState<Draft | null>(null)
  const [history, setHistory] = useState<History>({ past: [], present: items, future: [] })

  // Undo can restore the same list reference while a paste is pending.
  const revision = useRef(0)

  useLayoutEffect(() => {
    const unsubscribe = useOptimizerRequestStore.subscribe((current, previous) => {
      if (current.combatBuffs !== previous.combatBuffs || current.characterId !== previous.characterId) revision.current++
    })
    return () => {
      revision.current++
      unsubscribe()
    }
  }, [])

  if (history.present !== items) {
    setHistory({ past: [], present: items, future: [] })
    setDraft(null)
  }

  function change(next: CombatBuffItem[], past?: CombatBuffItem[][], future: CombatBuffItem[][] = []) {
    if (next === items) return

    past ??= [...history.past, items].slice(-HISTORY_LIMIT)
    setHistory({ past, present: next, future })
    commitCombatBuffs(next)
  }

  const cancel = () => setDraft(null)

  function start(buff: CombatBuff, groupId?: string) {
    if (buff.type === CombatBuffType.ActionModifier) {
      const available = characterAbilities(useOptimizerRequestStore.getState())
      if (available.length && !available.includes(AbilityKind.SKILL)) {
        buff = { ...buff, abilities: [available[0]] }
      }
    }

    setDraft({ buff, editing: false, currentGroupId: groupId, targetGroupId: groupId })
  }

  function edit(buff: CombatBuff) {
    if (draft?.editing && draft.buff.id === buff.id) return

    const groupId = locateItem(items, buff.id)?.group?.id
    setDraft({ buff, editing: true, currentGroupId: groupId, targetGroupId: groupId })
  }

  function updateDraft(buff: CombatBuff) {
    setDraft((current) => current?.buff.id === buff.id ? { ...current, buff } : current)
  }

  function chooseGroup(targetGroupId?: string) {
    setDraft((current) => current ? { ...current, targetGroupId } : current)
  }

  function commit() {
    if (!draft || !validEffect(draft.buff)) return

    const { buff, currentGroupId, targetGroupId, editing } = draft
    if (!editing) {
      const next = insertItem(items, buff, { groupId: targetGroupId })
      if (!next) return

      cancel()
      change(next)
      return
    }

    const updated = replaceItem(items, buff.id, (item) => {
      // The row checkbox can change while the editor is open.
      const next = { ...buff, disabled: item.disabled }
      return shallow(item, next) ? item : next
    })

    const result = currentGroupId === targetGroupId ? updated : moveItem(updated, buff.id, { groupId: targetGroupId })
    cancel()
    change(result)
  }

  function clear() {
    cancel()
    if (items.length) change([])
  }

  async function paste() {
    const pending = revision.current
    let item: CombatBuffItem | undefined

    try {
      item = await readBuffFromClipboard()
    } catch {
      if (pending === revision.current) Message.error(t(($) => $.ClipboardError))
      return
    }

    if (pending !== revision.current) return
    if (!item) {
      Message.error(t(($) => $.InvalidClipboard))
      return
    }

    change([...items, item])
  }

  function move(id: string, destination: Destination) {
    const next = moveItem(items, id, destination)
    if (next === items) return
    if (draft?.buff.id === id && draft.currentGroupId !== destination.groupId) {
      setDraft({ ...draft, currentGroupId: destination.groupId, targetGroupId: destination.groupId })
    }
    change(next)
  }

  function group(name: string, selectedIds: string[]) {
    const selected = new Set(selectedIds)
    const buffs: CombatBuff[] = []
    const remaining: CombatBuffItem[] = []

    for (const item of items) {
      if (!isGroup(item) && selected.has(item.id)) buffs.push(item)
      else remaining.push(item)
    }

    addGroup(remaining, name, buffs)
  }

  function groupEffect(buff: CombatBuff) {
    addGroup(removeItem(items, buff.id), '', [buff])
  }

  function addGroup(remaining: CombatBuffItem[], name: string, buffs: CombatBuff[]) {
    const group: CombatBuffGroup = {
      id: uuid(),
      name: name || t(($) => $.Group) + ' ' + (groups.length + 1),
      disabled: false,
      type: CombatBuffType.Group,
      buffs,
    }

    if (draft && buffs.some((buff) => buff.id === draft.buff.id)) {
      setDraft({ ...draft, currentGroupId: group.id, targetGroupId: group.id })
    }

    change([...remaining, group])
  }

  function removeGroupFromDraft(id: string) {
    if (draft?.currentGroupId === id) cancel()
    else if (draft?.targetGroupId === id) setDraft({ ...draft, targetGroupId: undefined })
  }

  function ungroup(id: string) {
    removeGroupFromDraft(id)
    change(ungroupItems(items, id))
  }

  function remove(id: string) {
    if (draft?.buff.id === id) cancel()
    else removeGroupFromDraft(id)
    change(removeItem(items, id))
  }

  function replaceBuff(buff: CombatBuff) {
    change(replaceItem(items, buff.id, (item) => isGroup(item) ? item : buff))
  }

  function toggle(id: string) {
    change(replaceItem(items, id, (item) => ({ ...item, disabled: !item.disabled })))
  }

  function rename(id: string, name: string) {
    change(replaceItem(items, id, (item) => isGroup(item) && item.name !== name ? { ...item, name } : item))
  }

  function duplicate(item: CombatBuffItem, groupId?: string) {
    const copy = isGroup(item)
      ? {
        ...item,
        id: uuid(),
        name: item.name + ' (2)',
        buffs: item.buffs.map((buff) => ({ ...buff, id: uuid() })),
      }
      : { ...item, id: uuid() }

    change(insertItem(items, copy, { groupId }) ?? items)
  }

  const { past, future } = history
  const previous = past.at(-1)
  const next = future.at(0)

  const undo = previous
    ? () => {
      cancel()
      change(previous, past.slice(0, -1), [items, ...future])
    }
    : undefined

  const redo = next
    ? () => {
      cancel()
      change(next, [...past, items], future.slice(1))
    }
    : undefined

  return {
    items,
    groups,
    draft,

    start,
    edit,
    updateDraft,
    chooseGroup,
    commit,
    cancel,

    replaceBuff,
    toggle,
    rename,
    duplicate,
    remove,
    move,
    group,
    groupEffect,
    ungroup,

    paste,
    clear,
    undo,
    redo,
  }
}
