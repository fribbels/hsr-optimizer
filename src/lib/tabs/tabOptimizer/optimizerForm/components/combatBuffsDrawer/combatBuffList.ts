import {
  type CombatBuff,
  type CombatBuffGroup,
  type CombatBuffItem,
  CombatBuffType,
} from 'types/form'

export type Destination = { groupId?: string, beforeId?: string }

export const isGroup = (item: CombatBuffItem): item is CombatBuffGroup => item.type === CombatBuffType.Group

export function countCombatBuffs(items: readonly CombatBuffItem[]): number {
  return items.reduce((total, item) => total + (isGroup(item) ? item.buffs.length : 1), 0)
}

export function flatten(items: CombatBuffItem[]): CombatBuff[] {
  return items.flatMap((item) => isGroup(item) ? item.buffs : [item])
}

export function locateItem(items: CombatBuffItem[], id: string) {
  const index = items.findIndex((item) => item.id === id)
  if (index !== -1) return { item: items[index], index, group: undefined }
  for (const group of items.filter(isGroup)) {
    const index = group.buffs.findIndex((item) => item.id === id)
    if (index !== -1) return { item: group.buffs[index], index, group }
  }
  return undefined
}

export function replaceItem(items: CombatBuffItem[], id: string, update: (item: CombatBuffItem) => CombatBuffItem | undefined): CombatBuffItem[] {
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

export function moveItem(items: CombatBuffItem[], id: string, { groupId, beforeId }: Destination): CombatBuffItem[] {
  const source = locateItem(items, id)
  if (!source) return items
  const group = items.find((item): item is CombatBuffGroup => isGroup(item) && item.id === groupId)
  if (groupId !== undefined && (!group || isGroup(source.item))) return items

  const siblings = group?.buffs ?? items
  const index = beforeId === undefined ? siblings.length : siblings.findIndex((item) => item.id === beforeId)
  if (index === -1) return items
  if (source.group === group && (index === source.index || index === source.index + 1)) return items

  const remaining = removeItem(items, id)
  const insertionIndex = source.group === group && source.index < index ? index - 1 : index
  if (group && !isGroup(source.item)) {
    const member = source.item
    return replaceItem(remaining, group.id, (item) => isGroup(item) ? { ...item, buffs: item.buffs.toSpliced(insertionIndex, 0, member) } : item)
  }
  return remaining.toSpliced(insertionIndex, 0, source.item)
}

export function groupItems(items: CombatBuffItem[], group: CombatBuffGroup, ids: string[]): CombatBuffItem[] {
  const selected = new Set(ids)
  const members = flatten(items).filter((buff) => selected.has(buff.id))
  let remaining = items
  for (const member of members) {
    remaining = removeItem(remaining, member.id)
  }
  return [...remaining, { ...group, buffs: members }]
}

export function ungroupItems(items: CombatBuffItem[], id: string): CombatBuffItem[] {
  const location = locateItem(items, id)
  if (!location || !isGroup(location.item)) return items
  const group = location.item
  let members = group.buffs
  if (group.disabled) {
    members = members.map((buff) => buff.disabled ? buff : { ...buff, disabled: true })
  }
  return items.toSpliced(location.index, 1, ...members)
}

export function duplicateItem(items: CombatBuffItem[], id: string, createId: () => string, copyName: (name: string) => string): CombatBuffItem[] {
  const location = locateItem(items, id)
  if (!location) return items
  const { item, group } = location
  if (isGroup(item)) {
    return [...items, { ...item, id: createId(), name: copyName(item.name), buffs: item.buffs.map((buff) => ({ ...buff, id: createId() })) }]
  }
  const copy = { ...item, id: createId() }
  return group ? replaceItem(items, group.id, () => ({ ...group, buffs: [...group.buffs, copy] })) : [...items, copy]
}
