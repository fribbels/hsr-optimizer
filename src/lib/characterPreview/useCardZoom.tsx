import { Button } from '@mantine/core'
import {
  cardDetailScale,
  cardStatsCenter,
  cardTotalW,
} from 'lib/constants/constantsUi'
import { observeWidth } from 'lib/hooks/useWidthLayout'
import {
  useLayoutEffect,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

const NOT_ZOOMED = Symbol('NOT_ZOOMED')

export interface CardZoom {
  /** Goes on CharacterPreview's cardScrollRef. */
  viewportRef: (viewport: HTMLDivElement | null) => void
  /** The scale that shows the whole card, or 0 before the viewport is measured. */
  fitScale: number
  scale: number
  zoomed: boolean
  canZoom: boolean
  toggleZoom: () => void
}

/**
 * Fit and Detail for the compact build card. Fit shows the whole card. Detail draws it at a readable scale with the
 * stats column centered in the scrolling viewport. Zoom applies to the content it was chosen for, so a new contentKey
 * opens fitted.
 */
export function useCardZoom(enabled: boolean, contentKey: unknown): CardZoom {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  const [viewportWidth, setViewportWidth] = useState(0)
  const [zoomedKey, setZoomedKey] = useState<unknown>(NOT_ZOOMED)

  const zoomed = zoomedKey === contentKey
  const fitScale = Math.min(1, viewportWidth / cardTotalW)
  // Zooming only helps when fitting shrinks the card below the readable scale.
  const canZoom = enabled && fitScale > 0 && fitScale < cardDetailScale
  // Before the first measurement, draw at the readable scale instead of full size.
  const scale = !zoomed && fitScale > 0 ? fitScale : Math.max(fitScale, cardDetailScale)

  useLayoutEffect(() => {
    if (!enabled || !viewport) return
    return observeWidth(viewport, setViewportWidth)
  }, [enabled, viewport])

  useLayoutEffect(() => {
    if (!enabled || !viewport || !viewportWidth) return
    viewport.scrollLeft = zoomed ? cardStatsCenter * scale - viewportWidth / 2 : 0
  }, [enabled, viewport, viewportWidth, zoomed, scale])

  return {
    viewportRef: setViewport,
    fitScale,
    scale,
    zoomed,
    canZoom,
    toggleZoom: () => setZoomedKey(zoomed ? NOT_ZOOMED : contentKey),
  }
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
