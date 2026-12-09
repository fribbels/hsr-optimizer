import { Button } from '@mantine/core'
import {
  cardDetailScale,
  cardStatsCenter,
  cardTotalW,
} from 'lib/constants/constantsUi'
import {
  useCallback,
  useLayoutEffect,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'

export interface CardZoom {
  /** Attach to the card's scroll viewport (CharacterPreview's cardScrollRef). */
  viewportRef: (viewport: HTMLDivElement | null) => void
  /** The scale that shows the whole card, or 0 before the viewport is measured. */
  fitScale: number
  /** The scale to draw the card at. */
  scale: number
  zoomed: boolean
  /** Zooming only helps when fitting shrinks the card below the readable detail scale. */
  canZoom: boolean
  toggleZoom: () => void
}

/**
 * Fit and Detail for the compact build card. Fit shows the whole card; Detail draws it at a readable scale and centers
 * the stats column in the horizontally scrolling viewport.
 */
export function useCardZoom({ enabled, contentKey, resetOnContentChange }: {
  enabled: boolean,
  /** Changing this re-applies the scroll position for new content. */
  contentKey: unknown,
  /** Return to Fit whenever the content changes. */
  resetOnContentChange: boolean,
}): CardZoom {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  const [viewportWidth, setViewportWidth] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const [shownContentKey, setShownContentKey] = useState(contentKey)

  if (contentKey !== shownContentKey) {
    setShownContentKey(contentKey)
    if (resetOnContentChange) setZoomed(false)
  }

  const fitScale = Math.min(1, viewportWidth / cardTotalW)
  const canZoom = enabled && fitScale > 0 && fitScale < cardDetailScale
  // Before the first measurement, draw at the detail scale rather than at full size.
  const scale = !zoomed && fitScale > 0 ? fitScale : Math.max(fitScale, cardDetailScale)

  useLayoutEffect(() => {
    if (!enabled || !viewport) return

    // A hidden viewport measures 0, so keep the last width. Flushing lets a newly shown card paint at its fitted scale.
    function measure() {
      const width = viewport?.clientWidth
      if (width) setViewportWidth(width)
    }

    measure()
    const observer = new ResizeObserver(() => flushSync(measure))
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [enabled, viewport])

  useLayoutEffect(() => {
    if (!enabled || !viewport || !viewportWidth) return
    viewport.scrollLeft = zoomed ? cardStatsCenter * scale - viewportWidth / 2 : 0
  }, [enabled, viewport, viewportWidth, zoomed, scale, shownContentKey])

  const toggleZoom = useCallback(() => setZoomed((value) => !value), [])

  return { viewportRef: setViewport, fitScale, scale, zoomed, canZoom, toggleZoom }
}

export function CardZoomToggle({ zoom, controls, className }: {
  zoom: CardZoom,
  /** The id of the card the toggle resizes. */
  controls: string,
  className?: string,
}) {
  const { t } = useTranslation('relicScorerTab', { keyPrefix: 'MobileCard' })

  return (
    <Button size='xs' variant='default' className={className} aria-controls={controls} onClick={zoom.toggleZoom}>
      {zoom.zoomed ? t(($) => $.Fit) : t(($) => $.Detail)}
    </Button>
  )
}
