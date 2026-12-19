import { validEffect } from 'lib/optimization/rotation/combatBuffFields'
import { AbilityKind } from 'lib/optimization/rotation/turnAbilityConfig'
import { SaveState } from 'lib/state/saveState'
import { useOptimizerRequestStore } from 'lib/stores/optimizerForm/useOptimizerRequestStore'
import {
  type Destination,
  duplicateItem,
  groupItems,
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
import { uuid } from 'lib/utils/miscUtils'
import {
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import {
  type CombatBuff,
  type CombatBuffItem,
  CombatBuffType,
} from 'types/form'
import { shallow } from 'zustand/shallow'

type Draft = { buff: CombatBuff, editing: boolean, currentGroupId?: string, targetGroupId?: string }
type History = { past: CombatBuffItem[][], present: CombatBuffItem[], future: CombatBuffItem[][] }
const HISTORY_LIMIT = 50

export type Editor = ReturnType<typeof useCombatBuffEditor>

export function useCombatBuffEditor() {
  const items = useOptimizerRequestStore((s) => s.combatBuffs)
  const characterId = useOptimizerRequestStore((s) => s.characterId)
  const groups = items.filter(isGroup)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [originalCharacter, setOriginalCharacter] = useState(characterId)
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

  if (history.present !== items || originalCharacter !== characterId) {
    setOriginalCharacter(characterId)
    setHistory({ past: [], present: items, future: [] })
    setDraft(null)
  }

  function change(next: CombatBuffItem[], past?: CombatBuffItem[][], future: CombatBuffItem[][] = []) {
    if (next === items) return
    past ??= [...history.past, items].slice(-HISTORY_LIMIT)
    setHistory({ past, present: next, future })
    useOptimizerRequestStore.getState().setCombatBuffs(next)
    SaveState.delayedSave()
  }

  const cancel = () => setDraft(null)
  const append = (item: CombatBuffItem) => change([...items, item])

  async function paste(read: () => Promise<CombatBuffItem | undefined>, invalid: () => void, failed: () => void) {
    const pending = revision.current
    let item: CombatBuffItem | undefined
    try {
      item = await read()
    } catch {
      if (pending === revision.current) failed()
      return
    }
    if (pending !== revision.current) return
    if (item) append(item)
    else invalid()
  }

  function move(id: string, destination: Destination) {
    const next = moveItem(items, id, destination)
    if (next === items) return
    if (draft?.buff.id === id && draft.currentGroupId !== destination.groupId) {
      setDraft({ ...draft, currentGroupId: destination.groupId, targetGroupId: destination.groupId })
    }
    change(next)
  }

  function group(name: string, ids: string[]) {
    const id = uuid()
    if (draft && ids.includes(draft.buff.id)) setDraft({ ...draft, currentGroupId: id, targetGroupId: id })
    change(groupItems(items, {
      id,
      name: name || t(($) => $.Group) + ' ' + (groups.length + 1),
      disabled: false,
      type: CombatBuffType.Group,
      buffs: [],
    }, ids))
  }

  function removeGroupFromDraft(id: string) {
    if (draft?.currentGroupId === id) cancel()
    else if (draft?.targetGroupId === id) setDraft({ ...draft, targetGroupId: undefined })
  }

  const previous = history.past.at(-1)
  return {
    items,
    groups,
    draft,
    cancel,
    replaceBuff: (buff: CombatBuff) => change(replaceItem(items, buff.id, (item) => isGroup(item) ? item : buff)),
    move,
    group,
    undo: previous !== undefined
      ? () => {
        cancel()
        change(previous, history.past.slice(0, -1), [items, ...history.future])
      }
      : undefined,
    redo: history.future.length
      ? () => {
        cancel()
        change(history.future[0], [...history.past, items], history.future.slice(1))
      }
      : undefined,
    clear: () => {
      cancel()
      if (items.length) change([])
    },
    paste,
    start: (buff: CombatBuff, groupId?: string) => {
      if (buff.type === CombatBuffType.ActionModifier) {
        const available = characterAbilities(useOptimizerRequestStore.getState())
        if (available.length && !available.includes(AbilityKind.SKILL)) buff = { ...buff, abilities: [available[0]] }
      }
      setDraft({ buff, editing: false, currentGroupId: groupId, targetGroupId: groupId })
    },
    edit: (buff: CombatBuff) => {
      if (draft?.editing && draft.buff.id === buff.id) return
      const groupId = locateItem(items, buff.id)?.group?.id
      setDraft({ buff, editing: true, currentGroupId: groupId, targetGroupId: groupId })
    },
    updateDraft: (buff: CombatBuff) => setDraft((draft) => draft?.buff.id === buff.id ? { ...draft, buff } : draft),
    chooseGroup: (targetGroupId?: string) => setDraft((draft) => draft ? { ...draft, targetGroupId } : draft),
    commit: () => {
      if (!draft || !validEffect(draft.buff)) return
      const { buff, targetGroupId, editing } = draft
      const next = editing
        ? replaceItem(items, buff.id, (item) => {
          const updated = { ...buff, disabled: item.disabled }
          return shallow(item, updated) ? item : updated
        })
        : [...items, buff]
      const groupId = locateItem(next, buff.id)?.group?.id
      cancel()
      change(targetGroupId === groupId ? next : moveItem(next, buff.id, { groupId: targetGroupId }))
    },
    remove: (id: string) => {
      if (draft?.buff.id === id) cancel()
      else removeGroupFromDraft(id)
      change(removeItem(items, id))
    },
    toggle: (id: string) => change(replaceItem(items, id, (item) => ({ ...item, disabled: !item.disabled }))),
    rename: (id: string, name: string) => change(replaceItem(items, id, (item) => isGroup(item) && item.name !== name ? { ...item, name } : item)),
    ungroup: (id: string) => {
      removeGroupFromDraft(id)
      change(ungroupItems(items, id))
    },
    duplicate: (item: CombatBuffItem) => change(duplicateItem(items, item.id, uuid, (name) => name + ' (2)')),
  }
}
