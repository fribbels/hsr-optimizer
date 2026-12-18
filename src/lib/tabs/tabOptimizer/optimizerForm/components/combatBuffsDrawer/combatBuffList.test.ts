import { TargetTag } from 'lib/optimization/engine/config/tag'
import {
  duplicateItem,
  groupItems,
  locateItem,
  moveItem,
  replaceItem,
  ungroupItems,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/combatBuffList'
import {
  type CombatBuff,
  type CombatBuffGroup,
  CombatBuffType,
} from 'types/form'
import {
  expect,
  test,
} from 'vitest'

function stat(id: string, disabled = false): CombatBuff {
  return { id, type: CombatBuffType.StatBuff, statKey: 'CD', value: 30, disabled, targetTag: TargetTag.FullTeam, damageTags: [], elementTags: [] }
}

function group(id: string, buffs: CombatBuff[] = [], disabled = false): CombatBuffGroup {
  return { id, type: CombatBuffType.Group, name: id, buffs, disabled }
}

test('moves in tree order and reuses unaffected branches and snapshots', () => {
  const a = stat('a')
  const b = stat('b')
  const c = stat('c')
  const source = group('source', [a, b])
  const destination = group('destination')
  const unaffected = group('unaffected')
  const items = [source, c, destination, unaffected]

  const moved = moveItem(items, c.id, { groupId: source.id, beforeId: b.id })
  expect(moved).toEqual([{ ...source, buffs: [a, c, b] }, destination, unaffected])
  expect(moved[1]).toBe(destination)
  expect(moved[2]).toBe(unaffected)
  const reordered = moveItem(moved, a.id, { groupId: source.id })
  expect(reordered[0]).toEqual({ ...source, buffs: [c, b, a] })
  const movedAcross = moveItem(reordered, a.id, { groupId: destination.id })
  expect(locateItem(movedAcross, a.id)?.group?.buffs).toEqual([a])
  expect(moveItem(moved, c.id, { beforeId: destination.id })).toEqual(items)
  expect(moveItem(items, destination.id, { beforeId: source.id })).toEqual([destination, source, c, unaffected])
  expect(source.buffs).toEqual([a, b])
})

test('preserves identity for rejected drops, unchanged order and missing edits', () => {
  const a = stat('a')
  const b = stat('b')
  const groupA = group('groupA', [a, b])
  const groupB = group('groupB')
  const items = [groupA, groupB]

  expect(moveItem(items, groupA.id, { groupId: groupB.id })).toBe(items)
  expect(moveItem(items, groupA.id, { beforeId: groupB.id })).toBe(items)
  expect(moveItem(items, groupB.id, {})).toBe(items)
  expect(moveItem(items, a.id, { groupId: groupA.id, beforeId: a.id })).toBe(items)
  expect(moveItem(items, a.id, { groupId: groupA.id, beforeId: b.id })).toBe(items)
  expect(moveItem(items, b.id, { groupId: groupA.id })).toBe(items)
  expect(moveItem(items, b.id, { groupId: groupB.id, beforeId: a.id })).toBe(items)
  expect(moveItem(items, b.id, { groupId: 'absent' })).toBe(items)
  expect(replaceItem(items, 'absent', () => undefined)).toBe(items)
  expect(ungroupItems(items, 'absent')).toBe(items)
})

test('groups selected effects in tree order and preserves disabled effects when ungrouping', () => {
  const a = stat('a')
  const b = stat('b', true)
  const c = stat('c')
  const source = group('source', [a, b])
  const destination = group('destination', [], true)
  const items = [source, c]
  const grouped = groupItems(items, destination, [c.id, b.id, a.id, c.id, source.id])
  expect(grouped).toEqual([{ ...source, buffs: [] }, { ...destination, buffs: [a, b, c] }])
  const ungrouped = ungroupItems(grouped, destination.id)
  expect(ungrouped).toEqual([grouped[0], { ...a, disabled: true }, b, { ...c, disabled: true }])
  expect(ungrouped[2]).toBe(b)
  expect(groupItems(items, destination, [])).toEqual([...items, destination])
  expect(ungroupItems([destination], destination.id)).toEqual([])
})

test('duplicates groups and nested effects with fresh IDs and an externally supplied copy name', () => {
  const groupA = group('groupA', [stat('a'), stat('b')])
  const items = [groupA]
  let nextId = 0
  const createId = () => String(++nextId)
  const copyName = (name: string) => `${name} copy`
  const duplicated = duplicateItem(items, groupA.id, createId, copyName)
  expect(duplicated).toEqual([groupA, { ...groupA, id: '1', name: 'groupA copy', buffs: [stat('2'), stat('3')] }])
  expect(duplicated[0]).toBe(groupA)
  expect(duplicateItem(items, 'a', createId, copyName)).toEqual([{ ...groupA, buffs: [...groupA.buffs, stat('4')] }])
})
