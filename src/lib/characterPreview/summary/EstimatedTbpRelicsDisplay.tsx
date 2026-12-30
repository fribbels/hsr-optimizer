import type {
  PreviewRelics,
  ShowcaseMetadata,
} from 'lib/characterPreview/characterPreviewController'
import styles from 'lib/characterPreview/summary/EstimatedTbpRelicsDisplay.module.css'
import {
  countRelicRolls,
  flatReduction,
} from 'lib/characterPreview/summary/statScoringSummaryController'
import {
  Parts,
  type SubStats,
} from 'lib/constants/constants'
import { relicCardH } from 'lib/constants/constantsUi'
import type { SingleRelicByPart } from 'lib/gpu/webgpuTypes'
import {
  useDefaultScoringEnabled,
  useScoringMetadata,
} from 'lib/hooks/useScoringMetadata'
import {
  type PotentialResult,
  ScoringCache,
} from 'lib/relics/scoring/relicScorer'
import { Assets } from 'lib/rendering/assets'
import { getDefaultScoringMetadata } from 'lib/stores/scoring/scoringStore'
import { RelicPreview } from 'lib/tabs/tabRelics/RelicPreview'
import { DeferCreate } from 'lib/ui/DeferredRender'
import { HorizontalDivider } from 'lib/ui/Dividers'
import { SuspenseNode } from 'lib/ui/SuspenseNode'
import {
  localeNumber_0,
  localeNumber_00,
  localeNumberComma,
} from 'lib/utils/i18nUtils'
import type { EstTbpWorkerOutput } from 'lib/worker/estTbpWorkerRunner'
import { handleWork } from 'lib/worker/estTbpWorkerRunner'
import {
  type CSSProperties,
  memo,
  useCallback,
  useLayoutEffect,
  useRef,
} from 'react'
import { useTranslation } from 'react-i18next'
import iconClasses from 'style/icons.module.css'
import { type CharacterId } from 'types/character'
import { type Nullable } from 'types/common'
import type { ReactElement } from 'types/components'
import { type ScoringMetadata } from 'types/metadata'
import type {
  Relic,
  RelicSubstatMetadata,
} from 'types/relic'

const relicPairWidth = 500
const nextColumnInset = 34
const compactGridStyle = { '--relic-card-height': `${relicCardH}px` } as CSSProperties

export const EstimatedTbpRelicsDisplay = memo(function EstimatedTbpRelicsDisplay({
  displayRelics,
  showcaseMetadata,
  compact,
}: {
  displayRelics: PreviewRelics,
  showcaseMetadata: ShowcaseMetadata,
  compact: boolean,
}) {
  const scoringMetadata = useScoringMetadata(showcaseMetadata.characterId)
  const useDefaultScoring = useDefaultScoringEnabled()
  const { t } = useTranslation('common')
  const { t: tShowcase } = useTranslation('relicScorerTab')
  const gridRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const grid = gridRef.current
    if (!compact || !grid) return

    // Fit the whole pair together so each substat stays aligned with its roll breakdown.
    const fit = (width: number) => {
      if (width <= nextColumnInset) return
      const columnWidth = Math.min(relicPairWidth, width - nextColumnInset)
      grid.style.setProperty('--column-width', `${columnWidth}px`)
      grid.style.setProperty('--pair-scale', String(columnWidth / relicPairWidth))
    }
    const observer = new ResizeObserver(([entry]) => fit(entry.contentRect.width))
    fit(grid.getBoundingClientRect().width)
    observer.observe(grid)
    return () => observer.disconnect()
  }, [compact])

  const scorer = useDefaultScoring
    ? new ScoringCache({ metadataResolver: getDefaultScoringMetadata })
    : new ScoringCache()

  function renderRelic(part: Parts) {
    const relic = displayRelics[part]
    const slotLabels = compact
      ? { name: t(($) => $.ReadableParts[part]), empty: tShowcase(($) => $.MobileCard.EmptyRelicSlot) }
      : undefined
    const card = (
      <RelicContainer
        scorer={scorer}
        weights={scoringMetadata.stats}
        characterId={showcaseMetadata.characterId}
        relic={relic}
        slotLabels={slotLabels}
      />
    )
    return compact && relic != null ? <div className={styles.pairFrame}>{card}</div> : card
  }

  return (
    <div className={styles.fullWidth}>
      <div
        ref={gridRef}
        className={compact ? `${styles.grid} ${styles.compact}` : styles.grid}
        style={compact ? compactGridStyle : undefined}
        role={compact ? 'region' : undefined}
        aria-label={compact ? tShowcase(($) => $.MobileCard.RelicAnalysis) : undefined}
        tabIndex={compact ? 0 : undefined}
      >
        <DeferCreate>
          {renderRelic(Parts.Head)}
          {renderRelic(Parts.Hands)}
        </DeferCreate>
        <DeferCreate>
          {renderRelic(Parts.Body)}
          {renderRelic(Parts.Feet)}
        </DeferCreate>
        <DeferCreate>
          {renderRelic(Parts.PlanarSphere)}
          {renderRelic(Parts.LinkRope)}
        </DeferCreate>
      </div>
    </div>
  )
})

export const RelicContainer = memo(function RelicContainer({ relic, weights, characterId, scorer, withoutPreview, slotLabels }: {
  relic: Relic | null,
  weights: Record<SubStats, number> | null,
  characterId: CharacterId | null,
  scorer?: ScoringCache,
  withoutPreview?: boolean,
  slotLabels?: { name: string, empty: string },
}) {
  // Showcase tab may pass undefined (not null) for missing relic slots
  if (relic == null) {
    return slotLabels
      ? (
        <div className={styles.card} role='group' aria-label={slotLabels.name}>
          <span className={`${styles.label} ${styles.emptySlot}`}>{slotLabels.empty}</span>
        </div>
      )
      : <div style={{ minHeight: relicCardH }} className={styles.card} />
  }
  scorer ??= new ScoringCache()
  const score = characterId ? scorer.getCurrentRelicScore(relic, characterId) : undefined
  const potential = characterId ? scorer.scoreRelicPotential(relic, characterId) : null

  if (withoutPreview) {
    return (
      <div style={{ width: 320, maxWidth: '100%', minHeight: relicCardH }}>
        <RelicAnalysisCard relic={relic} weights={weights} potential={potential} />
      </div>
    )
  }

  return (
    <div className={`${styles.card} ${styles.relicPair}`} role={slotLabels ? 'group' : undefined} aria-label={slotLabels?.name}>
      <RelicPreview relic={relic} unhoverable={true} score={score} />
      <RelicAnalysisCard relic={relic} weights={weights} potential={potential} />
    </div>
  )
})

function RelicAnalysisCard({ relic, weights, potential }: {
  relic: Relic,
  weights: Record<SubStats, number> | null,
  potential: PotentialResult | null,
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: relicCardH }} className={styles.fullWidth}>
      <DeferCreate>
        <div style={{ display: 'flex', gap: 10 }} className={styles.metricRow}>
          <EstbpMetricCard relic={relic} weights={weights} />
          <ScoringMetricCard potential={potential} relic={relic} weights={weights} />
        </div>
      </DeferCreate>
      <DeferCreate>
        <div className={styles.rollsCard}>
          <RollsCard potential={potential} relic={relic} weights={weights} />
        </div>
      </DeferCreate>
    </div>
  )
}

function RollsCard({ relic, potential, weights }: {
  relic: Relic,
  potential: PotentialResult | null,
  weights: Record<SubStats, number> | null,
}) {
  const { t } = useTranslation('charactersTab', { keyPrefix: 'CharacterPreview.EST-TBP.RollsCard' })

  const percent = potential?.currentPct ?? 0
  const percentDisplay = potential !== null ? localeNumber_0(percent) : '-'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%' }} className={styles.fullWidth}>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {relic.substats.concat(relic.previewSubstats).map((s, idx) => <RollLine key={idx} substat={s} weights={weights} />)}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 4 }} className={styles.perfectionSection}>
        <HorizontalDivider style={{ margin: 0, marginBlock: 0, marginTop: 13, marginBottom: 0, paddingBottom: 2 }} />
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span className={styles.label}>{t(($) => $.Perfection) /* Perfection */}</span>
          <span>{percentDisplay}%</span>
        </div>
        <div className={styles.progressBarOuter}>
          <div
            className={styles.progressBarInner}
            style={{
              width: `${percent}%`,
              background: `linear-gradient(
              to right,
              ${lowRollColor} 0%,
              ${midRollColor} 40%,
              ${highRollColor} 80%
            )`,
              backgroundSize: `${100 / (percent || 1) * 100}% 100%`,
            }}
          >
          </div>
        </div>
      </div>
    </div>
  )
}

const ScoringMetricCard = memo(function ScoringMetric({ potential, relic, weights }: {
  potential: PotentialResult | null,
  relic: Relic,
  weights: ScoringMetadata['stats'] | null,
}) {
  const { t } = useTranslation('charactersTab', { keyPrefix: 'CharacterPreview.EST-TBP.MetricsCard' })
  const rolls = weights ? countRelicRolls(relic, weights) : null
  return (
    <div
      className={styles.metricCard}
      style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span className={styles.metricLabel}>
          {t(($) => $.Rolls)}
        </span>
        <span className={styles.metricValue}>
          {rolls === null ? '-' : localeNumber_0(rolls)}
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span className={styles.metricLabel}>
          {t(($) => $.Potential)}
        </span>
        <span className={styles.metricValue}>
          {potential !== null ? localeNumber_0(potential.rerollAvgPct === 0 ? 0 : potential.rerollAvgPct - potential.currentPct) + '%' : '-'}
        </span>
      </div>
    </div>
  )
})

const EstbpMetricCard = memo(function EstbpMetricCard({ relic, weights }: {
  relic: Relic,
  weights: ScoringMetadata['stats'] | null,
}) {
  const { t } = useTranslation('charactersTab', { keyPrefix: 'CharacterPreview.EST-TBP.MetricsCard' })
  const estbpPromise = weights === null ? null : handleWork(relic, weights)
  const daysSelector = useCallback((output: EstTbpWorkerOutput) => {
    return localeNumberComma(Math.ceil(output.days))
    // localeNumberComma has an implicit dependancy on selected language
    // oxlint-disable-next-line eslint-plugin-react-hooks/exhaustive-deps
  }, [t])
  const estbpSelector = useCallback((output: EstTbpWorkerOutput) => {
    return localeNumberComma(Math.ceil(output.days * 240 / 40) * 40)
    // localeNumberComma has an implicit dependancy on selected language
    // oxlint-disable-next-line eslint-plugin-react-hooks/exhaustive-deps
  }, [t])
  return (
    <div
      className={styles.metricCard}
      style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span className={styles.metricLabel}>
          {t(($) => $.Days)}
        </span>
        {estbpPromise !== null
          ? (
            <SuspenseNode
              width={'60%'}
              height={27.9}
              textSpanClassName={styles.metricValue}
              promise={estbpPromise}
              selector={daysSelector}
              keepPrevious
            />
          )
          : '-'}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span className={styles.metricLabel}>
          {t(($) => $.TBP)}
        </span>
        {estbpPromise !== null
          ? (
            <SuspenseNode
              width={'60%'}
              height={27.9}
              textSpanClassName={styles.metricValue}
              promise={estbpPromise}
              selector={estbpSelector}
              keepPrevious
            />
          )
          : '-'}
      </div>
    </div>
  )
})

const highRollColor = '#0e7eff'
const midRollColor = '#63a9ff'
const lowRollColor = '#a5bcd9'

function HighRoll() {
  return <div className={styles.rollHigh} />
}

function MidRoll() {
  return <div className={styles.rollMid} />
}

function LowRoll() {
  return <div className={styles.rollLow} />
}

function RollLine({ substat, weights }: { substat: RelicSubstatMetadata | null, weights: ScoringMetadata['stats'] | null }) {
  if (substat == null) {
    return <div className={styles.rollLinePlaceholder} />
  }

  const weight = weights?.[substat.stat] ?? 0
  const weightDisplay = `⨯ ${localeNumber_00(weight * flatReduction(substat.stat))}`
  const rolls = substat.rolls ?? { high: 0, mid: 0, low: 0 }

  const totalRolls = Math.min(rolls.high + rolls.mid + rolls.low, 6)
  const high = Math.min(rolls.high, totalRolls)
  const mid = Math.min(rolls.mid, totalRolls - high)
  const low = totalRolls - high - mid
  const display: ReactElement[] = []
  let key = 0
  for (let i = 0; i < high; i++) display.push(<HighRoll key={key++} />)
  for (let i = 0; i < mid; i++) display.push(<MidRoll key={key++} />)
  for (let i = 0; i < low; i++) display.push(<LowRoll key={key++} />)

  return (
    <div className={styles.rollLine} style={(weight || weights === null) ? undefined : { opacity: 0.05 }}>
      <div className={styles.rollLineInner}>
        <img
          className={iconClasses.statIconWide}
          src={Assets.getStatIcon(substat.stat)}
        />
        {display}
      </div>
      <div>
        {weights === null ? '-' : weightDisplay}
      </div>
    </div>
  )
}
