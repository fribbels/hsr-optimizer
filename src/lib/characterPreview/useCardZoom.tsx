import { Button } from '@mantine/core'
import {
  IconZoomIn,
  IconZoomOut,
} from '@tabler/icons-react'
import {
  cardDetailScale,
  cardStatsCenter,
  cardTotalW,
} from 'lib/constants/constantsUi'
import { observeWidth } from 'lib/hooks/useWidthLayout'
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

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

function resolveCardScale(fitScale: number, zoomed: boolean): number {
  // Before the first measurement, draw at the readable scale instead of full size.
  if (fitScale === 0) return cardDetailScale
  if (!zoomed) return fitScale
  // Detail never draws smaller than fitting, which already shows the whole card.
  return Math.max(fitScale, cardDetailScale)
}

/**
 * Fit and Detail for the compact build card. Fit shows the whole card. Detail draws it at a readable scale with the
 * stats column centered in the scrolling viewport. Changing contentKey resets to Fit, so every card opens fitted,
 * including one that was zoomed earlier.
 */
export function useCardZoom(enabled: boolean, contentKey: unknown): CardZoom {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  const [viewportWidth, setViewportWidth] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const [zoomedContentKey, setZoomedContentKey] = useState(contentKey)

  // Reset during render, so the new card's first frame is already fitted.
  if (zoomedContentKey !== contentKey) {
    setZoomedContentKey(contentKey)
    setZoomed(false)
  }

  const fitScale = Math.min(1, viewportWidth / cardTotalW)
  // Zooming only helps when fitting shrinks the card below the readable scale.
  const canZoom = enabled && fitScale > 0 && fitScale < cardDetailScale
  const scale = resolveCardScale(fitScale, zoomed)

  useLayoutEffect(() => {
    if (!enabled || !viewport) return
    return observeWidth(viewport, setViewportWidth)
  }, [enabled, viewport])

  useLayoutEffect(() => {
    if (!enabled || !viewport || !viewportWidth) return
    viewport.scrollLeft = zoomed ? cardStatsCenter * scale - viewportWidth / 2 : 0
  }, [enabled, viewport, viewportWidth, zoomed, scale])

  const toggleZoom = useCallback(() => setZoomed((current) => !current), [])

  // Keeps its identity until a value changes, so callers can memoize elements built from it.
  return useMemo(
    () => ({ viewportRef: setViewport, fitScale, scale, zoomed, canZoom, toggleZoom }),
    [fitScale, scale, zoomed, canZoom, toggleZoom],
  )
}

export function CardZoomToggle({ zoom, controls, className }: {
  zoom: CardZoom,
  /** The id of the card the toggle resizes. */
  controls: string,
  className?: string,
}) {
  const { t } = useTranslation('relicScorerTab', { keyPrefix: 'MobileCard' })

  return (
    <Button
      size='xs'
      variant='default'
      className={className}
      leftSection={zoom.zoomed ? <IconZoomOut size={16} /> : <IconZoomIn size={16} />}
      aria-controls={controls}
      onClick={zoom.toggleZoom}
    >
      {zoom.zoomed ? t(($) => $.Fit) : t(($) => $.Detail)}
    </Button>
  )
}
