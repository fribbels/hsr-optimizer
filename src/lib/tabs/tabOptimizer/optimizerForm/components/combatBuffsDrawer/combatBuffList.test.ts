import { TargetTag } from 'lib/optimization/engine/config/tag'
import {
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
  expect(moveItem(reordered, a.id, { groupId: source.id, beforeId: c.id })).toEqual(moved)
  expect(moveItem(items, c.id, { groupId: destination.id })).toEqual([source, { ...destination, buffs: [c] }, unaffected])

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

  expect(moveItem(items, 'absent', {})).toBe(items)
  expect(moveItem(items, a.id, { beforeId: 'absent' })).toBe(items)
  expect(moveItem(items, groupA.id, { groupId: groupB.id })).toBe(items)
  expect(moveItem(items, groupA.id, { beforeId: groupB.id })).toBe(items)
  expect(moveItem(items, groupB.id, {})).toBe(items)
  expect(moveItem(items, a.id, { groupId: groupA.id, beforeId: a.id })).toBe(items)
  expect(moveItem(items, a.id, { groupId: groupA.id, beforeId: b.id })).toBe(items)
  expect(moveItem(items, b.id, { groupId: groupA.id })).toBe(items)
  expect(moveItem(items, b.id, { groupId: groupB.id, beforeId: a.id })).toBe(items)
  expect(moveItem(items, b.id, { groupId: 'absent' })).toBe(items)
  expect(replaceItem(items, 'absent', () => undefined)).toBe(items)
  expect(replaceItem(items, a.id, () => groupB)).toBe(items)
  expect(ungroupItems(items, 'absent')).toBe(items)
})

test('ungrouping preserves the group position and keeps disabled effects disabled', () => {
  const a = stat('a')
  const b = stat('b', true)
  const c = stat('c')
  const source = group('source', [a, b], true)

  const ungrouped = ungroupItems([source, c], source.id)
  expect(ungrouped).toEqual([{ ...a, disabled: true }, b, c])
  expect(ungrouped[1]).toBe(b)
  expect(ungroupItems([group('empty')], 'empty')).toEqual([])
})
