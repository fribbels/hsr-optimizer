// @vitest-environment jsdom
import { Message } from 'lib/interactions/message'
import { getDefaultForm } from 'lib/optimization/defaultForm'
import { AbilityKind } from 'lib/optimization/rotation/turnAbilityConfig'
import { Metadata } from 'lib/state/metadataInitializer'
import { SaveState } from 'lib/state/saveState'
import {
  getCharacterById,
  useCharacterStore,
} from 'lib/stores/character/characterStore'
import { useOptimizerRequestStore } from 'lib/stores/optimizerForm/useOptimizerRequestStore'
import * as clipboard from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/clipboard'
import { locateItem } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/combatBuffList'
import {
  makeHit,
  makeStat,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import {
  type Editor,
  useCombatBuffEditor,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/useCombatBuffEditor'
import {
  act,
  createElement,
} from 'react'
import {
  createRoot,
  type Root,
} from 'react-dom/client'
import {
  type CombatBuff,
  type CombatBuffGroup,
  type CombatBuffItem,
  CombatBuffType,
} from 'types/form'
import {
  afterEach,
  beforeEach,
  expect,
  test,
  vi,
} from 'vitest'

Metadata.initialize()

let root: Root | undefined
let editor: Editor

function mount(items: CombatBuffItem[] = []) {
  useOptimizerRequestStore.setState({ combatBuffs: items, characterId: '1102' })
  const container = document.createElement('div')
  const activeRoot = createRoot(container)
  root = activeRoot
  function Harness() {
    editor = useCombatBuffEditor()
    return null
  }

  function Session() {
    const characterId = useOptimizerRequestStore((s) => s.characterId)
    return createElement(Harness, { key: characterId })
  }

  act(() => activeRoot.render(createElement(Session)))
}

function group(id: string, buffs: CombatBuff[] = []): CombatBuffGroup {
  return { id, type: CombatBuffType.Group, name: id, buffs, disabled: false }
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.spyOn(SaveState, 'delayedSave').mockImplementation(() => {})
  useCharacterStore.setState(useCharacterStore.getInitialState())
  useOptimizerRequestStore.setState(useOptimizerRequestStore.getInitialState())
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  root = undefined
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('starts a new hit on base Seele with Basic when Skill is unavailable', () => {
  mount()
  act(() => editor.start(makeHit()))
  expect(editor.draft?.buff).toMatchObject({ abilities: [AbilityKind.BASIC] })
  act(() => editor.cancel())
  expect(editor.draft).toBeNull()
  expect(editor.items).toEqual([])
  expect(SaveState.delayedSave).not.toHaveBeenCalled()
})

test('commits only buff edits before a run and restores them after switching characters', () => {
  const form = getDefaultForm({ id: '1102' })
  const other = getDefaultForm({ id: '1005' })
  useCharacterStore.getState().setCharacters([
    { id: '1102', form, equipped: {} },
    { id: '1005', form: other, equipped: {} },
  ])
  mount()

  const effect = makeStat()
  act(() => editor.start(effect))
  expect(getCharacterById('1102')?.form).toBe(form)
  act(() => editor.commit())
  expect(getCharacterById('1102')?.form).toEqual({ ...form, combatBuffs: [effect] })
  act(() => editor.undo!())
  expect(getCharacterById('1102')?.form.combatBuffs).toEqual([])
  act(() => editor.redo!())

  const saved = getCharacterById('1102')!.form
  expect(saved.combatBuffs).toBe(editor.items)
  act(() => useOptimizerRequestStore.getState().loadForm(other))
  expect(editor.items).toEqual([])
  expect(getCharacterById('1005')?.form).toBe(other)
  act(() => useOptimizerRequestStore.getState().loadForm(saved))
  expect(editor.items).toEqual([effect])
  expect(getCharacterById('1102')?.form).toBe(saved)
  expect(SaveState.delayedSave).toHaveBeenCalledTimes(3)
})

test('saving an untouched effect closes the editor without writing or creating undo history', () => {
  const effect = makeStat()
  const original = [group('source', [effect])]
  mount(original)
  act(() => editor.edit(effect))
  act(() => editor.commit())
  expect(editor.draft).toBeNull()
  expect(editor.items).toBe(original)
  expect(editor.undo).toBeUndefined()
  expect(SaveState.delayedSave).not.toHaveBeenCalled()
})

test('saving an untouched draft after toggling the row keeps the toggle as the only undo step', () => {
  const effect = makeStat()
  const original = [effect]
  mount(original)
  act(() => editor.edit(effect))
  act(() => editor.toggle(effect.id))
  act(() => editor.commit())
  expect(editor.items[0].disabled).toBe(true)
  expect(SaveState.delayedSave).toHaveBeenCalledOnce()
  act(() => editor.undo?.())
  expect(editor.items).toBe(original)
  expect(editor.undo).toBeUndefined()
})

test('selecting the same row again keeps the draft and its pending group change', () => {
  const effect = makeStat()
  const target = group('target')
  mount([effect, target])
  const revised = { ...effect, value: 42 }
  act(() => editor.edit(effect))
  act(() => editor.updateDraft(revised))
  act(() => editor.chooseGroup(target.id))
  act(() => editor.edit(effect))
  expect(editor.draft).toMatchObject({ buff: revised, targetGroupId: target.id })
  expect(SaveState.delayedSave).not.toHaveBeenCalled()
})

test('saving only a group change moves the original effect in one undo step', () => {
  const effect = makeHit()
  const target = group('target')
  const original = [effect, target]
  mount(original)
  act(() => editor.edit(effect))
  act(() => editor.chooseGroup(target.id))
  act(() => editor.commit())
  expect(editor.items).toEqual([{ ...target, buffs: [effect] }])
  expect(SaveState.delayedSave).toHaveBeenCalledOnce()
  act(() => editor.undo?.())
  expect(editor.items).toBe(original)
  expect(editor.undo).toBeUndefined()
})

test('preserves a selected save group through reordering and follows a real parent change', () => {
  const edited = makeStat()
  const sibling = makeStat()
  const source = group('source', [edited, sibling])
  const target = group('target')
  const other = group('other')
  const original = [source, target, other]
  mount(original)

  act(() => editor.edit(edited))
  act(() => editor.chooseGroup(target.id))
  act(() => editor.move(edited.id, { groupId: source.id, beforeId: sibling.id }))
  expect(editor.items).toBe(original)
  expect(SaveState.delayedSave).not.toHaveBeenCalled()
  act(() => editor.move(edited.id, { groupId: source.id }))
  expect(editor.draft).toMatchObject({ currentGroupId: source.id, targetGroupId: target.id })
  act(() => editor.move(edited.id, { groupId: other.id }))
  expect(editor.draft).toMatchObject({ currentGroupId: other.id, targetGroupId: other.id })
  expect(SaveState.delayedSave).toHaveBeenCalledTimes(2)
  act(() => editor.undo?.())
  expect(editor.draft).toBeNull()
  expect(locateItem(editor.items, edited.id)?.group?.id).toBe(source.id)
  act(() => editor.redo?.())
  expect(locateItem(editor.items, edited.id)?.group?.id).toBe(other.id)
})

test('clears a removed destination, cancels a removed anchor, and saves the live disabled flag', () => {
  const edited = makeStat()
  const source = group('source', [edited])
  const target = group('target')
  mount([source, target])
  act(() => editor.edit(edited))
  act(() => editor.chooseGroup(target.id))
  act(() => editor.remove(target.id))
  expect(editor.draft).toMatchObject({ currentGroupId: source.id, targetGroupId: undefined })

  act(() => editor.toggle(edited.id))
  act(() => editor.updateDraft({ ...edited, value: 42 }))
  act(() => editor.commit())
  expect(editor.items).toEqual([{ ...source, buffs: [] }, { ...edited, value: 42, disabled: true }])
  expect(SaveState.delayedSave).toHaveBeenCalledTimes(3)

  act(() => editor.undo?.())
  expect(locateItem(editor.items, edited.id)?.item).toMatchObject({ value: edited.value, disabled: true })
  act(() => editor.redo?.())
  expect(locateItem(editor.items, edited.id)?.item).toMatchObject({ value: 42, disabled: true })
  act(() => editor.undo?.())
  act(() => editor.edit(edited))
  act(() => editor.remove(source.id))
  expect(editor.draft).toBeNull()
  expect(editor.redo).toBeUndefined()
})

test('saves a new effect directly into an empty group in one undo step', () => {
  const target = group('target')
  const original = [target]
  const effect = makeStat()
  mount(original)

  act(() => editor.start(effect, target.id))
  act(() => editor.commit())

  expect(editor.items).toEqual([{ ...target, buffs: [effect] }])
  expect(editor.draft).toBeNull()
  expect(SaveState.delayedSave).toHaveBeenCalledOnce()
  act(() => editor.undo?.())
  expect(editor.items).toBe(original)
  expect(editor.undo).toBeUndefined()
})

test('creates an empty group and groups selected root effects in display order', () => {
  const first = makeStat()
  const keep = makeHit()
  const last = makeStat()
  const existing = group('existing', [makeStat()])
  mount([first, existing, keep, last])

  act(() => editor.group('Empty', []))
  const empty = editor.groups[1]
  expect(empty).toMatchObject({ name: 'Empty', buffs: [] })

  act(() => editor.group('Selected', [last.id, first.id]))
  expect(editor.items).toEqual([
    existing,
    keep,
    empty,
    expect.objectContaining({ name: 'Selected', buffs: [first, last] }),
  ])
  expect(editor.items[0]).toBe(existing)
  expect(SaveState.delayedSave).toHaveBeenCalledTimes(2)
})

test('ignores a selected effect moved into another group before submission', () => {
  const moved = makeStat()
  const remaining = makeHit()
  const target = group('Target')
  mount([moved, remaining, target])

  const selection = [moved.id, remaining.id]
  act(() => editor.move(moved.id, { groupId: target.id }))
  act(() => editor.group('Selected', selection))
  expect(editor.groups.map((g) => g.buffs)).toEqual([[moved], [remaining]])

  act(() => editor.undo!())
  expect(editor.items).toEqual([remaining, { ...target, buffs: [moved] }])
})

test('moving a row into a new group keeps its draft and leaves its original group intact on undo', () => {
  const effect = makeStat()
  const source = group('source', [effect])
  const original = [source]
  mount(original)

  act(() => editor.edit(effect))
  act(() => editor.updateDraft({ ...effect, value: 42 }))
  act(() => editor.groupEffect(effect))

  const target = editor.groups[1]
  expect(editor.items).toEqual([{ ...source, buffs: [] }, expect.objectContaining({ buffs: [effect] })])
  expect(editor.draft).toMatchObject({ currentGroupId: target.id, targetGroupId: target.id, buff: { value: 42 } })
  expect(SaveState.delayedSave).toHaveBeenCalledOnce()
  act(() => editor.undo?.())
  expect(editor.items).toBe(original)
  expect(source.buffs).toEqual([effect])
})

test('duplicates groups and individual rows at the end of their own lists with fresh IDs', () => {
  const effect = { ...makeStat(), disabled: true }
  const source = group('Effects', [effect, makeHit()])
  const rootEffect = makeStat()
  const original = [rootEffect, source]
  mount(original)

  act(() => editor.duplicate(source))
  const copy = editor.groups[1]
  expect(copy.name).toBe('Effects (2)')
  expect(copy.buffs).toEqual(source.buffs.map((buff) => ({ ...buff, id: expect.any(String) })))
  const ids = [source, copy, ...source.buffs, ...copy.buffs].map((item) => item.id)
  expect(new Set(ids).size).toBe(ids.length)
  expect(editor.items[1]).toBe(source)

  act(() => editor.duplicate(effect, source.id))
  expect(editor.groups[0].buffs).toEqual([...source.buffs, { ...effect, id: expect.any(String) }])
  expect(editor.groups[0].buffs.at(-1)?.id).not.toBe(effect.id)

  act(() => editor.duplicate(rootEffect))
  expect(editor.items.at(-1)).toEqual({ ...rootEffect, id: expect.any(String) })
  expect(editor.items.at(-1)?.id).not.toBe(rootEffect.id)
  expect(SaveState.delayedSave).toHaveBeenCalledTimes(3)

  act(() => editor.undo?.())
  act(() => editor.undo?.())
  act(() => editor.undo?.())
  expect(editor.items).toBe(original)
})

test('groups through the same history and clears it on external replacement or a character change', () => {
  const effect = makeStat()
  const original = [effect]
  mount(original)
  act(() => editor.group('Effects', [effect.id]))
  const grouped = editor.items
  expect(grouped).toEqual([expect.objectContaining({ name: 'Effects', buffs: [effect] })])
  act(() => editor.undo?.())
  expect(editor.items).toBe(original)
  act(() => editor.redo?.())
  expect(editor.items).toBe(grouped)

  act(() => editor.start(makeStat()))
  act(() => useOptimizerRequestStore.setState({ combatBuffs: [...grouped] }))
  expect(editor.draft).toBeNull()
  expect(editor.undo).toBeUndefined()

  act(() => editor.toggle(grouped[0].id))
  expect(editor.undo).toBeDefined()
  act(() => editor.start(makeStat()))
  act(() => useOptimizerRequestStore.setState({ characterId: '1005' }))
  expect(editor.draft).toBeNull()
  expect(editor.undo).toBeUndefined()
  expect(SaveState.delayedSave).toHaveBeenCalledTimes(4)
})

test('keeps only fifty undo entries', () => {
  const effect = makeStat()
  mount([effect])
  for (let index = 0; index < 51; index++) act(() => editor.toggle(effect.id))
  for (let index = 0; index < 50; index++) act(() => editor.undo?.())
  expect(editor.undo).toBeUndefined()
  expect(editor.items[0].disabled).toBe(true)
})

test('reports invalid and inaccessible clipboard data without saving or adding undo steps', async () => {
  mount()
  const error = vi.spyOn(Message, 'error').mockImplementation(() => {})
  vi.spyOn(clipboard, 'readBuffFromClipboard')
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(Error('clipboard unavailable'))

  await editor.paste()
  await editor.paste()

  expect(error).toHaveBeenCalledTimes(2)
  expect(editor.items).toEqual([])
  expect(editor.undo).toBeUndefined()
  expect(SaveState.delayedSave).not.toHaveBeenCalled()
})

test('discards a pending paste after an edit and undo to the original list, and after closing', async () => {
  const effect = makeStat()
  const original = [effect]
  mount(original)
  const error = vi.spyOn(Message, 'error').mockImplementation(() => {})
  const read = vi.spyOn(clipboard, 'readBuffFromClipboard')
  const deferred = Promise.withResolvers<CombatBuffItem | undefined>()
  read.mockReturnValueOnce(deferred.promise)
  const pending = editor.paste()
  act(() => editor.toggle(effect.id))
  act(() => editor.undo?.())
  expect(editor.items).toBe(original)
  await act(async () => {
    deferred.resolve(makeStat())
    await pending
  })
  expect(editor.items).toBe(original)

  const closing = Promise.withResolvers<CombatBuffItem | undefined>()
  read.mockReturnValueOnce(closing.promise)
  const pendingClose = editor.paste()
  act(() => root?.unmount())
  root = undefined
  closing.reject(Error('clipboard unavailable'))
  await pendingClose
  expect(error).not.toHaveBeenCalled()
  expect(SaveState.delayedSave).toHaveBeenCalledTimes(2)
})

test('only the first successful parallel paste commits and its history can be replayed', async () => {
  mount()
  const first = Promise.withResolvers<CombatBuffItem | undefined>()
  const second = Promise.withResolvers<CombatBuffItem | undefined>()
  const error = vi.spyOn(Message, 'error').mockImplementation(() => {})
  vi.spyOn(clipboard, 'readBuffFromClipboard')
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise)

  const pending = [editor.paste(), editor.paste()]
  const pasted = makeStat()
  await act(async () => {
    second.resolve(pasted)
    first.resolve(makeStat())
    await Promise.all(pending)
  })
  expect(editor.items).toEqual([pasted])
  expect(SaveState.delayedSave).toHaveBeenCalledOnce()
  act(() => editor.undo?.())
  expect(editor.items).toEqual([])
  act(() => editor.redo?.())
  expect(editor.items).toEqual([pasted])
  expect(error).not.toHaveBeenCalled()
})
