// @vitest-environment jsdom
import {
  DAMAGE_TAG_FLAGS,
  DamageTag,
  ElementTag,
  TargetTag,
} from 'lib/optimization/engine/config/tag'
import { DamageFunctionType } from 'lib/optimization/engine/damage/damageCalculator'
import {
  parseClipboardItem,
  readBuffFromClipboard,
  writeBuffToClipboard,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/clipboard'
import {
  hitFormulas,
  makeHit,
  makeStat,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import {
  type CombatBuffGroup,
  CombatBuffType,
} from 'types/form'
import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest'

const historicalStat = '{"id":"stat","type":0,"disabled":false,"statKey":5,"value":-42.5,"targetTag":16,"damageTags":[],"elementTags":[]}'

function group(): CombatBuffGroup {
  return {
    type: CombatBuffType.Group,
    name: 'Effects',
    id: 'saved-group',
    disabled: true,
    buffs: [makeStat(), ...hitFormulas.map((kind) => ({ ...makeHit(kind), element: ElementTag.None, abilities: [] }))],
  }
}

afterEach(() => vi.unstubAllGlobals())

test.each(
  [
    [historicalStat, { statKey: 'ATK', value: -42.5, targetTag: TargetTag.FullTeam }],
    [
      '{"id":"crit","type":1,"disabled":false,"kind":1,"element":32,"abilities":["BASIC"],"critScalingStat":"ATK","critScalingValue":21.5,"critDamageType":[1024]}',
      { kind: DamageFunctionType.Crit, element: ElementTag.Quantum, critScalingValue: 21.5, critDamageType: [DamageTag.ASSIST] },
    ],
    [
      '{"id":"break","type":1,"disabled":true,"kind":3,"element":0,"abilities":[],"breakScaling":12.4}',
      { kind: DamageFunctionType.Break, element: ElementTag.None, breakScaling: 12.4, disabled: true, abilities: [] },
    ],
    [
      '{"id":"elation","type":1,"disabled":false,"kind":9,"element":2,"abilities":[],"elationScaling":13.75,"punchlineStacks":20}',
      { kind: DamageFunctionType.Elation, element: ElementTag.Fire, elationScaling: 13.75, punchlineStacks: 20 },
    ],
  ] as const,
)('accepts a literal historical payload %s', (payload, expected) => {
  const input = JSON.parse(payload)
  const effect = parseClipboardItem(input)
  expect(effect).toMatchObject(expected)
  expect(effect?.id).not.toBe(input.id)
})

test('accepts every damage filter but rejects the empty mask and combined masks as individual choices', () => {
  const stat = makeStat()
  expect(DAMAGE_TAG_FLAGS).toContain(DamageTag.ASSIST)
  expect(parseClipboardItem({ ...stat, damageTags: DAMAGE_TAG_FLAGS })).toMatchObject({ damageTags: DAMAGE_TAG_FLAGS })
  expect(parseClipboardItem({ ...stat, damageTags: [DamageTag.None] })).toBeUndefined()
  expect(parseClipboardItem({ ...stat, damageTags: [DamageTag.SKILL | DamageTag.ULT] })).toBeUndefined()
})

test('preserves hit filters on pasted Speed buffs', () => {
  const filters = { statKey: 'SPD', damageTags: [DamageTag.SKILL], elementTags: [ElementTag.Fire] }
  expect(parseClipboardItem({ ...makeStat(), ...filters })).toMatchObject(filters)
})

test('accepts a numeric zero CRIT rate but rejects a numeric string', () => {
  const hit = makeHit(DamageFunctionType.Additional)
  expect(parseClipboardItem({ ...hit, critRate: 0 })).toMatchObject({ critRate: 0 })
  expect(parseClipboardItem({ ...hit, critRate: '50' })).toBeUndefined()
})

test('round-trips all six variants with fresh group and child IDs', () => {
  const original = group()
  const copy = parseClipboardItem(JSON.parse(JSON.stringify(original)))
  if (copy?.type !== CombatBuffType.Group) throw Error('Expected group')
  expect(copy).toMatchObject({ name: original.name, disabled: true })
  const ids = new Set([copy.id, ...copy.buffs.map((effect) => effect.id)])
  expect(ids.size).toBe(8)
  expect(ids.has(original.id)).toBe(false)
  expect(copy.buffs).toHaveLength(original.buffs.length)
  copy.buffs.forEach((effect, index) => {
    expect(ids.has(original.buffs[index].id)).toBe(false)
    expect({ ...effect, id: original.buffs[index].id }).toEqual(original.buffs[index])
  })
})

test.each([0.5, -1, 49, '5', 'toString'])('rejects invalid stat key %s', (statKey) => {
  expect(parseClipboardItem({ ...makeStat(), statKey })).toBeUndefined()
})

test.each([
  { ...makeStat(), damageTags: [DamageTag.None] },
  { ...makeStat(), elementTags: [ElementTag.Fire, ElementTag.Fire] },
  { ...makeStat(), statKey: 'PHYSICAL_DMG_BOOST', damageTags: [DamageTag.BASIC] },
  { ...makeStat(), statKey: 'OHB', elementTags: [ElementTag.Fire] },
  { ...makeStat(), statKey: 'EHP', value: 100 },
  { ...makeStat(), statKey: 'DMG_RED', value: 100 },
  { ...makeStat(), targetTag: TargetTag.None },
  { ...makeHit(), abilities: ['BASIC', 'BASIC'] },
  { ...makeHit(), critDamageType: [DamageTag.ASSIST, DamageTag.ASSIST] },
  { ...makeHit(), element: 999 },
  { ...makeHit(DamageFunctionType.Additional), critRate: 101 },
  { ...makeHit(DamageFunctionType.Dot), dotBaseChance: Infinity },
  { ...makeHit(DamageFunctionType.Elation), punchlineStacks: 1.5 },
  group(),
])('rejects malformed or nested group members atomically (case %#)', (member) => {
  const original = group()
  expect(parseClipboardItem({ ...original, buffs: [...original.buffs, member] })).toBeUndefined()
})

test('writes only the stable stat key and keeps permission failure distinct from invalid content', async () => {
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)
  const failure = new DOMException('Clipboard unavailable', 'NotAllowedError')
  const readText = vi.fn().mockResolvedValueOnce(historicalStat).mockResolvedValueOnce('{').mockRejectedValueOnce(failure)
  vi.stubGlobal('navigator', { clipboard: { writeText, readText } })
  const item = await readBuffFromClipboard()
  if (!item) throw Error('Expected clipboard effect')
  await writeBuffToClipboard(item)
  expect(writeText).toHaveBeenCalledOnce()
  expect(JSON.parse(writeText.mock.calls[0][0])).toEqual({ ...JSON.parse(historicalStat), id: item.id, statKey: 'ATK' })
  await expect(readBuffFromClipboard()).resolves.toBeUndefined()
  await expect(readBuffFromClipboard()).rejects.toBe(failure)
})
