import classes from 'lib/characterPreview/scoring/RollStripeBar.module.css'
import { alignRollStripe } from 'lib/characterPreview/scoring/rollStripeGeometry'
import type { TierColors } from 'lib/characterPreview/scoring/substatRollColors'
import type { AggregatedStatRolls } from 'lib/characterPreview/scoring/substatRollsAggregator'
import {
  useLayoutEffect,
  useRef,
} from 'react'

const MIN_CAP = 18
const MAX_CAP = 36
const ROLL_STRIPE_TIERS = [
  { tier: 'high', ratio: 1 },
  { tier: 'mid', ratio: 0.9 },
  { tier: 'low', ratio: 0.8 },
] as const

function computeCap(maxRolls: number): number {
  return Math.min(Math.max(MIN_CAP, maxRolls), MAX_CAP)
}

export function RollStripeBar({ entry, colors, maxRolls }: {
  entry: AggregatedStatRolls,
  colors: TierColors,
  maxRolls: number,
}) {
  const cap = computeCap(maxRolls)
  const stripeRef = useRef<SVGSVGElement>(null)

  useLayoutEffect(() => {
    const svg = stripeRef.current
    const track = svg?.parentElement
    if (!svg || !track) return

    let frame = 0
    let lastLeft = Number.NaN
    let lastWidth = 0
    let lastPixelRatio = 0
    let resolution: MediaQueryList | undefined

    const update = () => {
      const { left, width } = track.getBoundingClientRect()
      const pixelRatio = window.devicePixelRatio
      if (!width || (left === lastLeft && width === lastWidth && pixelRatio === lastPixelRatio)) return

      const layoutWidth = Number.parseFloat(getComputedStyle(track).width)
      if (!(layoutWidth > 0)) return

      lastLeft = left
      lastWidth = width
      lastPixelRatio = pixelRatio
      const displayScale = width / layoutWidth
      const layoutLeft = left / displayScale
      const pixelsPerLayoutPixel = pixelRatio * displayScale
      alignRollStripe(svg, layoutLeft, layoutWidth, pixelsPerLayoutPixel)
    }

    function scheduleUpdate() {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        update()
      })
    }

    function watchResolution() {
      resolution?.removeEventListener('change', watchResolution)
      resolution = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
      resolution.addEventListener('change', watchResolution)
      scheduleUpdate()
    }

    const onScroll = ({ target }: Event) => {
      if (target === document || target === window || (target instanceof Element && target.contains(track))) {
        scheduleUpdate()
      }
    }

    const onTransitionEnd = ({ target }: TransitionEvent) => {
      if (target instanceof Element && target.contains(track)) scheduleUpdate()
    }

    const observer = new ResizeObserver(update)
    observer.observe(track)
    window.addEventListener('resize', scheduleUpdate)
    window.addEventListener('scroll', onScroll, { capture: true, passive: true })
    window.addEventListener('transitionend', onTransitionEnd, true)
    watchResolution()
    update()

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', scheduleUpdate)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('transitionend', onTransitionEnd, true)
      resolution?.removeEventListener('change', watchResolution)
      cancelAnimationFrame(frame)
    }
  }, [cap, entry.high, entry.mid, entry.low])

  return (
    <div className={classes.track}>
      <svg
        ref={stripeRef}
        className={classes.stripes}
        data-roll-stripe-cap={cap}
        aria-hidden='true'
        preserveAspectRatio='none'
        shapeRendering='crispEdges'
      >
        {ROLL_STRIPE_TIERS.map(({ tier, ratio }) => (
          <path
            key={tier}
            data-roll-stripe-count={entry[tier]}
            data-roll-stripe-ratio={ratio}
            fill={colors[tier]}
          />
        ))}
      </svg>
    </div>
  )
}
