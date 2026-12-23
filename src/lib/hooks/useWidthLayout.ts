import {
  type RefObject,
  useLayoutEffect,
  useState,
} from 'react'
import { flushSync } from 'react-dom'

export enum WidthLayout {
  UNMEASURED = 'UNMEASURED',
  NARROW = 'NARROW',
  WIDE = 'WIDE',
}

/**
 * Reports an element's width now and on every resize, skipping the 0 a hidden element measures. Each report commits
 * synchronously, so the next painted frame already uses it. Returns the function that stops observing.
 */
export function observeWidth(element: HTMLElement, onWidth: (width: number) => void): () => void {
  // Keep fractional pixels for card scaling. Rounding up makes a fitted card scroll sideways.
  const initialWidth = element.getBoundingClientRect().width
  if (initialWidth) onWidth(initialWidth)

  const observer = new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width
    if (width) flushSync(() => onWidth(width))
  })
  observer.observe(element)
  return () => observer.disconnect()
}

/** Classifies an element's width against one breakpoint. Only the classification is state, so resizes within a layout skip re-rendering. */
export function useWidthLayout(ref: RefObject<HTMLElement | null>, wideMinWidth: number): WidthLayout {
  const [layout, setLayout] = useState(WidthLayout.UNMEASURED)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    return observeWidth(element, (width) => setLayout(Math.round(width) >= wideMinWidth ? WidthLayout.WIDE : WidthLayout.NARROW))
  }, [ref, wideMinWidth])

  return layout
}
