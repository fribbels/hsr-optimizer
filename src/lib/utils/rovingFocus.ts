import type { KeyboardEvent } from 'react'

const PREVIOUS_KEYS = new Set(['ArrowUp', 'ArrowLeft'])
const NEXT_KEYS = new Set(['ArrowDown', 'ArrowRight'])

/**
 * Arrow keys, Home and End move focus among a container's buttons. Pair it with tabIndex 0 on one button and -1 on the
 * rest, so a long set of buttons is a single tab stop.
 */
export function moveFocusAmongButtons(event: KeyboardEvent<HTMLElement>) {
  const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button'))
  const index = buttons.findIndex((button) => button === document.activeElement)
  if (index < 0) return

  let next: number
  if (PREVIOUS_KEYS.has(event.key)) next = Math.max(index - 1, 0)
  else if (NEXT_KEYS.has(event.key)) next = Math.min(index + 1, buttons.length - 1)
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = buttons.length - 1
  else return

  event.preventDefault()
  buttons[next].focus()
}
