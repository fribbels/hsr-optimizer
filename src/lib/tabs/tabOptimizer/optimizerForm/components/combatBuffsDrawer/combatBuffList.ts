import {
  type CombatBuffGroup,
  type CombatBuffItem,
  CombatBuffType,
} from 'types/form'

export type Destination = { groupId?: string, beforeId?: string }

export const isGroup = (item: CombatBuffItem): item is CombatBuffGroup => item.type === CombatBuffType.Group

export function countCombatBuffs(items: readonly CombatBuffItem[]): number {
  return items.reduce((total, item) => total + (isGroup(item) ? item.buffs.length : 1), 0)
}

export function locateItem(items: CombatBuffItem[], id: string) {
  const index = items.findIndex((item) => item.id === id)
  if (index !== -1) return { item: items[index], index, group: undefined }

  for (const group of items) {
    if (!isGroup(group)) continue

    const memberIndex = group.buffs.findIndex((buff) => buff.id === id)
    if (memberIndex !== -1) return { item: group.buffs[memberIndex], index: memberIndex, group }
  }
}

export function replaceItem(
  items: CombatBuffItem[],
  id: string,
  update: (item: CombatBuffItem) => CombatBuffItem | undefined,
): CombatBuffItem[] {
  const location = locateItem(items, id)
  if (!location) return items

  const { item, index, group } = location
  const next = update(item)
  if (next === item) return items
  if (!group) return next ? items.with(index, next) : items.toSpliced(index, 1)

  if (next && isGroup(next)) return items
  const buffs = next ? group.buffs.with(index, next) : group.buffs.toSpliced(index, 1)
  return items.with(items.indexOf(group), { ...group, buffs })
}

export function removeItem(items: CombatBuffItem[], id: string): CombatBuffItem[] {
  return replaceItem(items, id, () => undefined)
}

export function moveItem(items: CombatBuffItem[], id: string, destination: Destination): CombatBuffItem[] {
  const source = locateItem(items, id)
  if (!source) return items

  // Dropping on either edge of the same row must not create an undo step.
  if (source.group?.id === destination.groupId) {
    const siblings = source.group?.buffs ?? items
    if (destination.beforeId === id || destination.beforeId === siblings[source.index + 1]?.id) return items
  }

  // Resolve the destination after removal so a forward move cannot shift the insertion point.
  const remaining = removeItem(items, id)
  return insertItem(remaining, source.item, destination) ?? items
}

export function insertItem(
  items: CombatBuffItem[],
  item: CombatBuffItem,
  { groupId, beforeId }: Destination,
): CombatBuffItem[] | undefined {
  if (groupId === undefined) return insertBefore(items, item, beforeId)
  if (isGroup(item)) return undefined

  const groupIndex = items.findIndex((candidate) => candidate.id === groupId)
  const group = items[groupIndex]
  if (!group || !isGroup(group)) return undefined

  const buffs = insertBefore(group.buffs, item, beforeId)
  return buffs && items.with(groupIndex, { ...group, buffs })
}

function insertBefore<T extends CombatBuffItem>(items: T[], item: T, beforeId?: string) {
  if (beforeId === undefined) return [...items, item]

  const index = items.findIndex((other) => other.id === beforeId)
  return index === -1 ? undefined : items.toSpliced(index, 0, item)
}

export function ungroupItems(items: CombatBuffItem[], id: string): CombatBuffItem[] {
  const index = items.findIndex((item) => item.id === id)
  const group = items[index]
  if (!group || !isGroup(group)) return items

  let members = group.buffs
  if (group.disabled) {
    members = members.map((buff) => buff.disabled ? buff : { ...buff, disabled: true })
  }

  return items.toSpliced(index, 1, ...members)
}
