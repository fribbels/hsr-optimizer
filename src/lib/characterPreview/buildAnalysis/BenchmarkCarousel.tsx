import classes from 'lib/characterPreview/buildAnalysis/CharacterScoringSummary.module.css'
import {
  type ReactNode,
  type SyntheticEvent,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

// Matches the order in ScoringColumnsSection.
enum Build {
  Baseline,
  Character,
  Benchmark,
  Perfect,
}

const scrollDurationMs = 200

function offsetFromCenter(viewport: HTMLElement, card: Element) {
  const rect = card.getBoundingClientRect()
  return rect.left + rect.width / 2 - viewport.getBoundingClientRect().left - viewport.clientWidth / 2
}

export function BenchmarkCarousel({ children }: { children: ReactNode }) {
  const { t } = useTranslation('charactersTab')
  const { t: tShowcase } = useTranslation('relicScorerTab')
  const label = tShowcase(($) => $.MobileCard.BenchmarkComparison)
  const [active, setActive] = useState(Build.Character)
  const viewportRef = useRef<HTMLDivElement>(null)
  const animationFrame = useRef<number | null>(null)
  const labels = ['0%', t(($) => $.CharacterPreview.BuildAnalysis.CombatResults.Character), '100%', '200%']
  const currentBuild = useEffectEvent(() => active)

  function stopAnimation(viewport: HTMLElement) {
    if (animationFrame.current === null) return
    cancelAnimationFrame(animationFrame.current)
    animationFrame.current = null
    viewport.style.removeProperty('scroll-snap-type')
  }

  function animateToCard(viewport: HTMLElement, card: Element) {
    const start = viewport.scrollLeft
    const distance = offsetFromCenter(viewport, card)
    if (Math.abs(distance) < 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      stopAnimation(viewport)
      viewport.scrollLeft = start + distance
      return
    }

    // Native snap would pull each intermediate frame to the nearest card.
    if (animationFrame.current !== null) cancelAnimationFrame(animationFrame.current)
    viewport.style.scrollSnapType = 'none'
    const startedAt = performance.now()
    const tick = (now: number) => {
      const progress = Math.min(1, Math.max(0, now - startedAt) / scrollDurationMs)
      viewport.scrollLeft = start + distance * (1 - (1 - progress) ** 3)
      if (progress < 1) animationFrame.current = requestAnimationFrame(tick)
      else stopAnimation(viewport)
    }
    animationFrame.current = requestAnimationFrame(tick)
  }

  function trackScroll({ currentTarget: viewport }: SyntheticEvent<HTMLDivElement>) {
    if (animationFrame.current !== null) return
    const columns = viewport.firstElementChild
    if (!columns || !viewport.clientWidth) return
    let nearest = Infinity
    let current = Build.Character
    for (const [index, card] of Array.from(columns.children).entries()) {
      const distance = Math.abs(offsetFromCenter(viewport, card))
      if (distance < nearest) {
        nearest = distance
        current = index
      }
    }
    setActive(current)
  }

  function interrupt(event: SyntheticEvent<HTMLDivElement>) {
    if (animationFrame.current === null) return
    stopAnimation(event.currentTarget)
    // Cancelling before the first frame leaves the viewport still, so no scroll event will follow.
    trackScroll(event)
  }

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const center = () => {
      stopAnimation(viewport)
      const card = viewport.firstElementChild?.children[currentBuild()]
      if (card && viewport.clientWidth) viewport.scrollLeft += offsetFromCenter(viewport, card)
    }
    const observer = new ResizeObserver(center)
    observer.observe(viewport)
    if (viewport.firstElementChild) observer.observe(viewport.firstElementChild)
    center()
    return () => {
      stopAnimation(viewport)
      observer.disconnect()
    }
  }, [])

  function selectBuild(index: Build) {
    const viewport = viewportRef.current
    const card = viewport?.firstElementChild?.children[index]
    if (viewport && card) animateToCard(viewport, card)
    setActive(index)
  }

  return (
    <div className={classes.carousel}>
      <div className={classes.buildPicker} role='group' aria-label={label}>
        {labels.map((name, index) => (
          <button type='button' key={index} aria-pressed={active === index} onClick={() => selectBuild(index)}>
            {name}
          </button>
        ))}
      </div>
      <div
        className={classes.benchmarkViewport}
        ref={viewportRef}
        onScroll={trackScroll}
        onPointerDown={interrupt}
        onWheel={interrupt}
        onKeyDown={interrupt}
        role='region'
        aria-label={label}
        tabIndex={0}
      >
        {children}
      </div>
    </div>
  )
}
