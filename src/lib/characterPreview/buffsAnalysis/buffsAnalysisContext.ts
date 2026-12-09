import { rem } from '@mantine/core'
import { BUFF_TYPE } from 'lib/optimization/buffSource'
import type { DamageTag } from 'lib/optimization/engine/config/tag'
import { createContext } from 'react'

export const TEXT_DIM = '#ffffff40'
export const TEXT_PRIMARY = '#ffffffd9'

export const GROUP_ORDER: BUFF_TYPE[] = [
  BUFF_TYPE.PRIMARY,
  BUFF_TYPE.SETS,
  BUFF_TYPE.CHARACTER,
  BUFF_TYPE.LIGHTCONE,
]

export const PILL_SIZE = { padding: `0 ${rem(4)}`, fontSize: rem(9), lineHeight: rem(16) } as const

export const FilterContext = createContext<DamageTag | null>(null)
export const FilterChangeContext = createContext<((f: DamageTag | null) => void) | null>(null)
