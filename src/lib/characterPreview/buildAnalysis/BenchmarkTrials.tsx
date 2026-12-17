import classes from 'lib/characterPreview/buildAnalysis/CharacterScoringSummary.module.css'
import layoutClasses from 'lib/layout/layout.module.css'
import {
  type ReactNode,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

enum Trial {
  Peek = 'Peek',
  Tabs = 'Tabs',
  Pair = 'Pair',
  Original = 'Original',
}

// Matches the order in ScoringColumnsSection.
enum Build {
  Baseline,
  Character,
  Benchmark,
  Perfect,
}

const peekScrollMs = 200

function offsetFromCenter(viewport: HTMLElement, card: Element) {
  const rect = card.getBoundingClientRect()
  return rect.left + rect.width / 2 - viewport.getBoundingClientRect().left - viewport.clientWidth / 2
}

// Temporary development controls. Keep the same mounted columns when switching layouts.
export function BenchmarkTrials({ label, children }: { label: string, children: ReactNode }) {
  const { t } = useTranslation('charactersTab')
  const [trial, setTrial] = useState(Trial.Peek)
  const [active, setActive] = useState(Build.Character)
  const [comparison, setComparison] = useState(Build.Benchmark)
  const viewportRef = useRef<HTMLDivElement>(null)
  const animationFrame = useRef<number | null>(null)
  const selected = trial === Trial.Pair ? comparison : active
  const labels = ['0%', t(($) => $.CharacterPreview.BuildAnalysis.CombatResults.Character), '100%', '200%']
  const scrollable = trial === Trial.Peek || trial === Trial.Original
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
      const progress = Math.min(1, Math.max(0, now - startedAt) / peekScrollMs)
      viewport.scrollLeft = start + distance * (1 - (1 - progress) ** 3)
      if (progress < 1) animationFrame.current = requestAnimationFrame(tick)
      else stopAnimation(viewport)
    }
    animationFrame.current = requestAnimationFrame(tick)
  }

  // The phone page's overflow-x: auto traps sticky elements. Only opt out while this trial is visible.
  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const page = viewport?.closest(`.${layoutClasses.pageContent}`)
    if (!viewport || !page) return
    const observer = new ResizeObserver(() => page.classList.toggle(classes.trialPage, viewport.clientWidth > 0))
    observer.observe(viewport)
    return () => {
      observer.disconnect()
      page.classList.remove(classes.trialPage)
    }
  }, [])

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (!viewport || !scrollable) return
    const center = () => {
      stopAnimation(viewport)
      const card = viewport.firstElementChild?.children[currentBuild()]
      if (card && viewport.clientWidth) viewport.scrollLeft += offsetFromCenter(viewport, card)
    }
    const trackScroll = () => {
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
    const observer = new ResizeObserver(center)
    observer.observe(viewport)
    if (viewport.firstElementChild) observer.observe(viewport.firstElementChild)
    center()
    viewport.addEventListener('scroll', trackScroll)
    return () => {
      stopAnimation(viewport)
      observer.disconnect()
      viewport.removeEventListener('scroll', trackScroll)
    }
  }, [trial, scrollable])

  function selectTrial(mode: Trial) {
    if (mode === Trial.Pair && trial !== Trial.Pair && active !== Build.Character) setComparison(active)
    setTrial(mode)
  }

  function selectBuild(index: Build) {
    if (trial === Trial.Pair) {
      setComparison(index)
      return
    }
    const viewport = viewportRef.current
    const card = viewport?.firstElementChild?.children[index]
    if (trial === Trial.Peek && viewport && card) animateToCard(viewport, card)
    setActive(index)
  }

  return (
    <div className={classes.trials} data-trial={trial} data-build={selected}>
      <div className={classes.trialControls}>
        <div className={classes.trialPicker} role='group' aria-label='Layout trial'>
          <span>Trial</span>
          {Object.values(Trial).map((mode) => (
            <button type='button' key={mode} aria-pressed={trial === mode} onClick={() => selectTrial(mode)}>
              {mode}
            </button>
          ))}
        </div>
        {trial !== Trial.Original && (
          <div className={classes.buildPicker} role='group' aria-label={label}>
            {trial === Trial.Pair && <span>{labels[Build.Character]}</span>}
            {labels.map((name, index) =>
              trial === Trial.Pair && index === Build.Character
                ? null
                : (
                  <button type='button' key={index} aria-pressed={selected === index} onClick={() => selectBuild(index)}>
                    {name}
                  </button>
                )
            )}
          </div>
        )}
      </div>
      <div
        className={classes.benchmarkViewport}
        ref={viewportRef}
        onPointerDown={(event) => stopAnimation(event.currentTarget)}
        onWheel={(event) => stopAnimation(event.currentTarget)}
        onKeyDown={(event) => stopAnimation(event.currentTarget)}
        role='region'
        aria-label={label}
        tabIndex={scrollable ? 0 : undefined}
      >
        {children}
      </div>
    </div>
  )
}
