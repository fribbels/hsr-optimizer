import { rem } from '@mantine/core'
import styles from 'lib/characterPreview/summary/DpsScoreGradeRuler.module.css'
import { useSimScore } from 'lib/characterPreview/useSimScoringHooks'
import type { AKeyValue } from 'lib/optimization/engine/config/keys'
import { SimScoreGrades } from 'lib/scoring/dpsScore'
import {
  resolveRulerLabel,
  SCORING_CONFIG_REGISTRY,
} from 'lib/scoring/scoringConfig'
import { formatSimScore } from 'lib/scoring/simScoringUtils'
import type { Languages } from 'lib/utils/i18nUtils'
import {
  type CSSProperties,
  memo,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { ScoringConfigType } from 'types/metadata'

// --- Static data ---

const liftedGrades: Record<string, boolean> = {
  'WTF+': true,
  'SSS+': true,
  'SS+': true,
  'S+': true,
  'A+': true,
  'B+': true,
  'C+': true,
  'D+': true,
  'F+': true,
}

const reversedLanguages: Partial<Record<Languages, boolean>> = {}

const sortedGrades = Object.entries(SimScoreGrades).sort((a, b) => b[1] - a[1])

// --- Layout dimensions ---

const RULER_WIDTH = 1092
const CHART_HEIGHT = 150
const MARGIN_TOP = 45
const MARGIN_LR = 20
const CHART_AREA_WIDTH = RULER_WIDTH - 2 * MARGIN_LR // 1052
const CHART_AREA_HEIGHT = 50 // CHART_HEIGHT - MARGIN_TOP - MARGIN_BOTTOM(55)
const BAR_HEIGHT = 20

// Label vertical spacing (matching original Recharts offsets)
const LOW = 10
const HIGH = 28
const LIFT = 36

// Bottom label Y = bottom of bar + offset
const BOTTOM_Y = MARGIN_TOP + BAR_HEIGHT

// --- Pure helpers (module-scope, no allocations per render) ---

function calculateScaledPosition(gradeValue: number, minimum: number, benchmark: number, maximum: number): string {
  if (minimum === 0 && maximum === 0) return `${gradeValue / 2}%`
  const percentOfBenchmark = gradeValue / 100
  if (gradeValue <= 100) {
    return toPercent(minimum + (benchmark - minimum) * percentOfBenchmark, minimum, maximum)
  } else {
    const percentAboveBenchmark = (gradeValue - 100) / 100
    return toPercent(benchmark + (maximum - benchmark) * percentAboveBenchmark, minimum, maximum)
  }
}

function toPercent(value: number, minimum: number, maximum: number): string {
  const range = maximum - minimum
  if (range <= 0) return '0%'
  return `${(value - minimum) / range * 100}%`
}

// --- Component ---

function computeGradientVars(minimum: number, benchmark: number, maximum: number): CSSProperties {
  const range = maximum - minimum
  if (range <= 0) return defaultGradientVars
  const benchRatio = (benchmark - minimum) / range
  const maxRatio = (maximum - benchmark) / range
  return {
    '--grad-point-1': '0%',
    '--grad-point-2': `${benchRatio / 2 * 100}%`,
    '--grad-point-3': `${benchRatio * 0.75 * 100}%`,
    '--grad-point-4': `${benchRatio * 100}%`,
    '--grad-point-5': `${(maxRatio / 4 + benchRatio) * 100}%`,
    '--grad-point-6': `${(maxRatio / 2 + benchRatio) * 100}%`,
    '--grad-point-7': `${(maxRatio * 0.75 + benchRatio) * 100}%`,
    '--grad-point-8': '100%',
  } as CSSProperties
}

const defaultGradientVars: CSSProperties = {}

const smoothTransition = 'all 0.5s ease-in-out'
type RulerState = {
  transition: string | undefined,
  minimum: number,
  benchmark: number,
  maximum: number,
  barPercent: string,
  scorePercent: string,
  minPercent: string,
  benchPercent: string,
  maxPercent: string,
  gradientVars: CSSProperties,
}

const initialState: RulerState = {
  transition: smoothTransition,
  minimum: 0,
  benchmark: 0,
  maximum: 0,
  barPercent: '0%',
  scorePercent: '0%',
  minPercent: '0%',
  benchPercent: '50%',
  maxPercent: '100%',
  gradientVars: defaultGradientVars,
}

const emptyState: RulerState = {
  transition: undefined,
  minimum: 0,
  benchmark: 0,
  maximum: 0,
  barPercent: '0%',
  scorePercent: '0%',
  minPercent: '0%',
  benchPercent: '50%',
  maxPercent: '100%',
  gradientVars: defaultGradientVars,
}

export const DpsScoreGradeRuler = memo(function DpsScoreGradeRuler({ configType, compact }: {
  configType: ScoringConfigType,
  compact: boolean,
}) {
  const { i18n } = useTranslation('common')

  const scoringResult = useSimScore(configType)

  const [state, setState] = useState<RulerState>(initialState)

  const derivedState = useMemo<RulerState>(() => {
    if (!scoringResult) {
      return emptyState
    }

    const minimum = scoringResult.baselineSimScore
    const benchmark = scoringResult.benchmarkSimScore
    const maximum = scoringResult.maximumSimScore
    const score = Math.min(maximum, Math.max(scoringResult.originalSimScore, minimum))

    const range = maximum - minimum
    const scoreRatio = range > 0 ? (score - minimum) / range : 0
    const minBarRatio = 5 / CHART_AREA_WIDTH

    return {
      transition: smoothTransition,
      minimum,
      benchmark,
      maximum,
      barPercent: `${Math.max(scoreRatio, minBarRatio) * 100}%`,
      scorePercent: toPercent(score, minimum, maximum),
      minPercent: toPercent(minimum, minimum, maximum),
      benchPercent: toPercent(benchmark, minimum, maximum),
      maxPercent: toPercent(maximum, minimum, maximum),
      gradientVars: computeGradientVars(minimum, benchmark, maximum),
    }
  }, [scoringResult])

  useEffect(() => {
    setState(derivedState)
  }, [derivedState])

  const { transition, minimum, benchmark, maximum, barPercent, scorePercent, minPercent, benchPercent, maxPercent, gradientVars } = state

  const entry = SCORING_CONFIG_REGISTRY[configType]
  const buffStat = scoringResult?.simulationMetadata.buffStat
  const thousands = entry.thousands
  const dmgLabel = resolveRulerLabel(entry, buffStat)
  const reversedLabels = reversedLanguages[i18n.resolvedLanguage as Languages]
  const numberOffset = reversedLabels ? LOW : HIGH
  const dmgOffset = reversedLabels ? HIGH : LOW

  // Compact labels only SS (the benchmark) and AEON. Neither is a lifted grade, so the lifted label row and its LIFT height
  // are dropped.
  const chartMargin = compact ? 'clamp(20px, 8%, 36px)' : MARGIN_LR
  return (
    <div
      className={styles.ruler}
      style={{ ...gradientVars, width: compact ? '100%' : RULER_WIDTH, height: compact ? CHART_HEIGHT - LIFT : CHART_HEIGHT }}
    >
      <div className={styles.chartArea} style={{ left: chartMargin, right: chartMargin }}>
        <BackgroundGradient transition={transition} />

        <ScoreFillBar barPercent={barPercent} transition={transition} />

        <ScoreIndicator scorePercent={scorePercent} transition={transition} />

        <MinimumTick
          percent={minPercent}
          dmgLabel={dmgLabel}
          value={minimum}
          numberOffset={numberOffset}
          dmgOffset={dmgOffset}
          transition={transition}
          buffStat={buffStat}
          thousands={thousands}
        />

        <BenchmarkTick
          percent={benchPercent}
          dmgLabel={dmgLabel}
          value={benchmark}
          numberOffset={numberOffset}
          dmgOffset={dmgOffset}
          transition={transition}
          buffStat={buffStat}
          thousands={thousands}
        />

        <MaximumTick
          percent={maxPercent}
          dmgLabel={dmgLabel}
          value={maximum}
          numberOffset={numberOffset}
          dmgOffset={dmgOffset}
          transition={transition}
          buffStat={buffStat}
          thousands={thousands}
        />

        <GradeTicks minimum={minimum} benchmark={benchmark} maximum={maximum} transition={transition} compact={compact} />
      </div>
    </div>
  )
})

const BackgroundGradient = memo(function({ transition }: { transition: string | undefined }) {
  return (
    <div
      className={styles.gradientBg}
      style={{ top: MARGIN_TOP, height: BAR_HEIGHT, transition }}
    />
  )
})

const ScoreFillBar = memo(function({ barPercent, transition }: { barPercent: string, transition: string | undefined }) {
  return (
    <div
      className={styles.scoreFill}
      style={{ top: MARGIN_TOP, height: BAR_HEIGHT, clipPath: `inset(0 calc(100% - ${barPercent}) 0 0)`, transition }}
    />
  )
})

const ScoreIndicator = memo(function({ scorePercent, transition }: { scorePercent: string, transition: string | undefined }) {
  return (
    <div
      className={styles.scoreMarker}
      style={{
        left: scorePercent,
        top: MARGIN_TOP,
        height: BAR_HEIGHT,
        width: 4,
        transition,
      }}
    />
  )
})

interface ReferenceTickProps {
  percent: string
  dmgOffset: number
  numberOffset: number
  dmgLabel: string
  value: number
  buffStat?: AKeyValue
  thousands: boolean
  bottomLabel?: string
  transition: string | undefined
}

function ReferenceTick({ percent, dmgOffset, numberOffset, dmgLabel, value, buffStat, thousands, bottomLabel, transition }: ReferenceTickProps) {
  return (
    <div className={styles.tick} style={{ left: percent, transition }}>
      <div className={styles.tickLine} style={{ top: MARGIN_TOP, height: BAR_HEIGHT }} />
      <span className={styles.topLabel} style={{ top: MARGIN_TOP - dmgOffset }}>{dmgLabel}</span>
      <span className={styles.topLabel} style={{ top: MARGIN_TOP - numberOffset }}>
        {formatSimScore(value, buffStat, thousands ? 0 : 1, thousands)}
      </span>
      {bottomLabel && (
        <span className={styles.bottomLabel} style={{ top: BOTTOM_Y + LOW }}>
          {bottomLabel}
        </span>
      )}
    </div>
  )
}

const MinimumTick = memo(function(props: ReferenceTickProps) {
  return <ReferenceTick {...props} bottomLabel='0%' />
})

const BenchmarkTick = memo(function(props: ReferenceTickProps) {
  return <ReferenceTick {...props} />
})

const MaximumTick = memo(function(props: ReferenceTickProps) {
  return <ReferenceTick {...props} bottomLabel='200%' />
})

const GradeTicks = memo(function({ minimum, benchmark, maximum, transition, compact }: {
  minimum: number,
  benchmark: number,
  maximum: number,
  transition: string | undefined,
  compact: boolean,
}) {
  return (
    <>
      {sortedGrades.map(([grade, gradeScore]) => (
        <GradeTick
          key={grade}
          grade={grade}
          gradeScore={gradeScore}
          left={calculateScaledPosition(gradeScore, minimum, benchmark, maximum)}
          transition={transition}
          showLabel={!compact || gradeScore === SimScoreGrades.SS || gradeScore === SimScoreGrades.AEON}
        />
      ))}
    </>
  )
})

function GradeTick({ grade, gradeScore, left, transition, showLabel }: {
  grade: string,
  gradeScore: number,
  left: string,
  transition: string | undefined,
  showLabel: boolean,
}) {
  const base = liftedGrades[grade] ? LIFT : 0
  return (
    <div className={styles.tick} style={{ left, transition }}>
      <div className={styles.tickLine} style={{ top: MARGIN_TOP, height: BAR_HEIGHT }} />
      {showLabel && (
        <>
          <span className={styles.bottomLabel} style={{ top: BOTTOM_Y + base + LOW }}>{grade}</span>
          <span className={styles.bottomLabel} style={{ top: BOTTOM_Y + base + HIGH, fontSize: rem(11) }}>{gradeScore}%</span>
        </>
      )}
    </div>
  )
}
