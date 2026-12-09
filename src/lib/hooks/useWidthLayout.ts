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
 * Classifies an element's width against one breakpoint. Only the classification is state, so resizing within a layout
 * does not re-render. A hidden element measures 0 and keeps its last layout; when it is shown again the new layout is
 * committed synchronously, so the first visible frame already uses it.
 */
export function useWidthLayout(ref: RefObject<HTMLElement | null>, wideMinWidth: number): WidthLayout {
  const [layout, setLayout] = useState(WidthLayout.UNMEASURED)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return

    function measure() {
      const width = element?.clientWidth
      if (width) setLayout(width >= wideMinWidth ? WidthLayout.WIDE : WidthLayout.NARROW)
    }

    measure()
    const observer = new ResizeObserver(() => flushSync(measure))
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, wideMinWidth])

  return layout
}
