import type { TFunction } from 'i18next'
import { BenchmarkTrials } from 'lib/characterPreview/buildAnalysis/BenchmarkTrials'
import { BuffsAnalysisDisplay } from 'lib/characterPreview/buildAnalysis/BuffsAnalysisDisplay'
import classes from 'lib/characterPreview/buildAnalysis/CharacterScoringSummary.module.css'
import {
  BaselineScoringColumn,
  CharacterScoringColumn,
  ScoringColumnKind,
  SimulationScoringColumn,
} from 'lib/characterPreview/buildAnalysis/ScoringColumns'
import { ShowcaseSource } from 'lib/characterPreview/CharacterPreviewComponents'
import type {
  PreviewRelics,
  ShowcaseMetadata,
} from 'lib/characterPreview/characterPreviewController'
import { DPSScoreDisclaimer } from 'lib/characterPreview/DPSScoreDisclaimer'
import { SimScoringContext } from 'lib/characterPreview/SimScoringContext'
import { DpsScoreGradeRuler } from 'lib/characterPreview/summary/DpsScoreGradeRuler'
import { DpsScoreMainStatUpgradesTable } from 'lib/characterPreview/summary/DpsScoreMainStatUpgradesTable'
import { DpsScoreSubstatUpgradesTable } from 'lib/characterPreview/summary/DpsScoreSubstatUpgradesTable'
import { DpsScoreTeammateUpgradesTable } from 'lib/characterPreview/summary/DpsScoreTeammateUpgradesTable'
import { EstimatedTbpRelicsDisplay } from 'lib/characterPreview/summary/EstimatedTbpRelicsDisplay'
import summaryStyles from 'lib/characterPreview/summary/summaryStyles.module.css'
import {
  useScoringPipeline,
  useSimPreview,
} from 'lib/characterPreview/useSimScoringHooks'
import { ElementToDamage } from 'lib/constants/constants'
import {
  defaultGap,
  SHOWCASE_ANALYSIS_HEADING_SIZE,
} from 'lib/constants/constantsUi'
import { Assets } from 'lib/rendering/assets'
import {
  CONFIG_FIELD_MAP,
  resolveComboLabel,
  SCORING_CONFIG_REGISTRY,
} from 'lib/scoring/scoringConfig'
import { formatSimScore } from 'lib/scoring/simScoringUtils'
import type { SimulationScore } from 'lib/scoring/simScoringUtils'
import { ColorizedTitleWithInfo } from 'lib/ui/ColorizedLink'
import {
  DeferCreate,
  DeferCreateProvider,
} from 'lib/ui/DeferredRender'
import { VerticalDivider } from 'lib/ui/Dividers'
import { SuspenseNode } from 'lib/ui/SuspenseNode'
import { numberToLocaleString } from 'lib/utils/i18nUtils'
import {
  Fragment,
  memo,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { Form } from 'types/form'
import { ScoringConfigType } from 'types/metadata'

const nullPromise = Promise.resolve(null)

// ─── Primitives used by ScoringBenchmarksPanel ───────────────────────────────

function ScoringNumber(props: {
  label: string,
  number?: number,
  precision?: number,
  useGrouping?: boolean,
  suffix?: string,
  formattedValue?: string,
}) {
  const precision = props.precision ?? 1
  const value = props.number ?? 0
  const show = value !== 0
  const formatted = props.formattedValue
    ?? `${numberToLocaleString(value, precision, props.useGrouping)}${props.suffix ?? ''}`
  return (
    <div style={{ display: 'flex', gap: 15, justifyContent: 'space-between' }}>
      <span className={summaryStyles.secondaryLabel}>{props.label}</span>
      <span className={summaryStyles.value}>{show && formatted}</span>
    </div>
  )
}

function ScoringText(props: {
  label: string,
  text?: string,
}) {
  const value = props.text ?? ''
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 1, justifyContent: 'space-between' }}>
      <span className={summaryStyles.secondaryLabel}>{props.label}</span>
      <span className={summaryStyles.value}>{value}</span>
    </div>
  )
}

function ScoringTeammate({ form, index }: {
  form: Form,
  index: 0 | 1 | 2,
}) {
  const { t } = useTranslation('common')
  const teammate = form[`teammate${index}`]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
      <img src={Assets.getCharacterAvatarById(teammate.characterId)} className={classes.teammateIcon} />
      <span className={classes.annotation}>
        {t(($) => $.EidolonNShort, {
          eidolon: teammate.characterEidolon,
        })}
      </span>
      <img src={Assets.getLightConeIconById(teammate.lightCone)} className={classes.teammateIcon} />
      <span className={classes.annotation}>
        {t(($) => $.SuperimpositionNShort, {
          superimposition: teammate.lightConeSuperimposition,
        })}
      </span>
    </div>
  )
}

// ─── ScoringBenchmarksPanel ──────────────────────────────────────────────────

function ScoringBenchmarksPanel({ configType, compact }: { configType: ScoringConfigType, compact: boolean }) {
  const { t } = useTranslation('charactersTab')
  const { t: tShowcase } = useTranslation('relicScorerTab')
  const viewportRef = useRef<HTMLDivElement>(null)

  const title = <div className={classes.sectionTitle}>{t(($) => $.CharacterPreview.BuildAnalysis.SimulatedBenchmarks)}</div>
  const summary = (
    <DeferCreate key='summary'>
      <div className={classes.benchmarkSummary}>
        {!compact && title}
        <BenchmarkDefaultLayout configType={configType} />
      </div>
    </DeferCreate>
  )
  const comparison = compact && import.meta.env.DEV
    ? (
      <Fragment key='trials'>
        {title}
        <DeferCreate>
          <BenchmarkTrials label={tShowcase(($) => $.MobileCard.BenchmarkComparison)}>
            <ScoringColumnsSection configType={configType} compact={false} viewportRef={viewportRef} />
          </BenchmarkTrials>
        </DeferCreate>
      </Fragment>
    )
    : (
      <Fragment key='comparison'>
        {compact && title}
        <div
          ref={viewportRef}
          className={classes.benchmarkViewport}
          role={compact ? 'region' : undefined}
          aria-label={compact ? tShowcase(($) => $.MobileCard.BenchmarkComparison) : undefined}
          tabIndex={compact ? 0 : undefined}
        >
          <DeferCreate>
            <ScoringColumnsSection configType={configType} compact={compact} viewportRef={viewportRef} />
          </DeferCreate>
        </div>
      </Fragment>
    )

  // Compact leads with the scrolling column comparison under the title. Desktop leads with the teammate and result summary.
  return compact ? [comparison, summary] : [summary, comparison]
}

function BenchmarkDefaultLayout({ configType }: { configType: ScoringConfigType }) {
  const { t } = useTranslation('charactersTab', { keyPrefix: 'CharacterPreview' })
  const preview = useSimPreview(configType)
  const scoringPipeline = useScoringPipeline(configType)
  const scoringPromise = scoringPipeline?.scoringPromise ?? nullPromise
  if (preview === null) return null

  const entry = SCORING_CONFIG_REGISTRY[configType]
  const buffStat = preview.characterMetadata.scoringMetadata[CONFIG_FIELD_MAP[configType]]?.buffStat
  const thousands = entry.thousands
  return (
    <div className={classes.columnCardFilled} style={{ width: '100%' }}>
      <div className={classes.columnFilledBody}>
        <div className={classes.benchmarkLayout}>
          <DeferCreate>
            <div style={{ display: 'flex', flexDirection: 'column', gap: defaultGap }}>
              <div className={classes.sectionLabel} style={{ margin: '5px auto' }}>
                {t(($) => $.BuildAnalysis.SimulationTeammates)}
              </div>
              <div className={classes.benchmarkTeammates}>
                <ScoringTeammate form={preview.simForm} index={0} />
                <ScoringTeammate form={preview.simForm} index={1} />
                <ScoringTeammate form={preview.simForm} index={2} />
              </div>
            </div>
          </DeferCreate>

          <div className={classes.benchmarkDivider}>
            <VerticalDivider />
          </div>

          <DeferCreate>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className={classes.sectionLabel} style={{ margin: '5px auto' }}>
                {t(($) => $.BuildAnalysis.CombatResults.Header)}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }} className={classes.combatResultsWidth}>
                <ScoringText
                  label={t(($) => $.BuildAnalysis.CombatResults.Primary)}
                  text={resolveComboLabel(entry, buffStat)}
                />
                <ScoringNumber
                  label={t(($) => $.BuildAnalysis.CombatResults.Character)}
                  number={preview.originalSimResult.simScore}
                  formattedValue={formatSimScore(preview.originalSimResult.simScore, buffStat, 1, thousands)}
                />
                <ScoringNumber
                  label={t(($) => $.BuildAnalysis.CombatResults.Baseline)}
                  number={preview.baselineSimResult.simScore}
                  formattedValue={formatSimScore(preview.baselineSimResult.simScore, buffStat, 1, thousands)}
                />
                <SuspenseNode
                  promise={scoringPromise}
                  fallback={<ScoringNumber label={t(($) => $.BuildAnalysis.CombatResults.Benchmark)} />}
                  selector={(result: SimulationScore | null) => {
                    if (result === null) return null
                    return (
                      <ScoringNumber
                        label={t(($) => $.BuildAnalysis.CombatResults.Benchmark)}
                        number={result.benchmarkSimScore}
                        formattedValue={formatSimScore(result.benchmarkSimScore, buffStat, 1, thousands)}
                      />
                    )
                  }}
                />
                <SuspenseNode
                  promise={scoringPromise}
                  fallback={<ScoringNumber label={t(($) => $.BuildAnalysis.CombatResults.Maximum)} />}
                  selector={(result: SimulationScore | null) => {
                    if (result === null) return null
                    return (
                      <ScoringNumber
                        label={t(($) => $.BuildAnalysis.CombatResults.Maximum)}
                        number={result.maximumSimScore}
                        formattedValue={formatSimScore(result.maximumSimScore, buffStat, 1, thousands)}
                      />
                    )
                  }}
                />
                <SuspenseNode
                  promise={scoringPromise}
                  fallback={<ScoringNumber label={t(($) => $.AlgorithmSlider.Labels[entry.configType])} />}
                  selector={(result: SimulationScore | null) => {
                    if (result === null) return null
                    return (
                      <ScoringNumber
                        label={t(($) => $.AlgorithmSlider.Labels[entry.configType])}
                        number={result.percent * 100}
                        precision={2}
                        suffix='%'
                      />
                    )
                  }}
                />
              </div>
            </div>
          </DeferCreate>
        </div>
      </div>
    </div>
  )
}
// ─── ScoringColumnsSection ────────────────────────────────────────────────────

function ScoringColumnsSection({ configType, compact, viewportRef }: {
  configType: ScoringConfigType,
  compact: boolean,
  viewportRef: RefObject<HTMLDivElement | null>,
}) {
  const characterMetadata = useSimPreview(configType)?.characterMetadata
  const characterColumnRef = useRef<HTMLDivElement>(null)

  // Keep the character column centered in the compact scroller while the viewport or the columns resize. Stop once the
  // user scrolls, which shows as scrollLeft no longer matching the last centering. The baseline column sits to its left,
  // so its resizes are observed too.
  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const character = characterColumnRef.current
    if (!compact || !viewport || !character) return

    let centeredScrollLeft: number | undefined
    const centerCharacter = () => {
      if (!viewport.clientWidth) return
      if (centeredScrollLeft !== undefined && viewport.scrollLeft !== centeredScrollLeft) {
        observer.disconnect()
        return
      }

      const characterRect = character.getBoundingClientRect()
      const viewportLeft = viewport.getBoundingClientRect().left
      viewport.scrollLeft += characterRect.left + characterRect.width / 2 - viewportLeft - viewport.clientWidth / 2
      centeredScrollLeft = viewport.scrollLeft
    }

    const observer = new ResizeObserver(centerCharacter)
    centerCharacter()
    observer.observe(viewport)
    observer.observe(character)
    if (character.previousElementSibling) observer.observe(character.previousElementSibling)
    return () => observer.disconnect()
  }, [characterMetadata?.id, compact, configType, viewportRef])

  if (!characterMetadata) return null
  const characterId = characterMetadata.id
  const elementalDmgValue = ElementToDamage[characterMetadata.element]
  const element = characterMetadata.element

  return (
    <div className={classes.scoringColumns}>
      <BaselineScoringColumn
        characterId={characterId}
        elementalDmgValue={elementalDmgValue}
        element={element}
        characterMetadata={characterMetadata}
        configType={configType}
      />

      <CharacterScoringColumn
        ref={characterColumnRef}
        characterId={characterId}
        elementalDmgValue={elementalDmgValue}
        element={element}
        characterMetadata={characterMetadata}
        configType={configType}
      />

      <SimulationScoringColumn
        characterId={characterId}
        elementalDmgValue={elementalDmgValue}
        element={element}
        characterMetadata={characterMetadata}
        type={ScoringColumnKind.BENCHMARK}
        configType={configType}
      />

      <SimulationScoringColumn
        characterId={characterId}
        elementalDmgValue={elementalDmgValue}
        element={element}
        characterMetadata={characterMetadata}
        type={ScoringColumnKind.PERFECT}
        configType={configType}
      />
    </div>
  )
}

// ─── CharacterScoringSummary ──────────────────────────────────────────────────

function UpgradeTableSection({ title, compact, children }: { title: string, compact: boolean, children: ReactNode }) {
  return (
    <DeferCreate>
      <div style={{ display: 'flex', gap: defaultGap, flexDirection: 'column', width: '100%', alignItems: 'center' }}>
        <div className={classes.sectionTitle}>{title}</div>
        <div className={classes.wideDetail} tabIndex={compact ? 0 : undefined}>{children}</div>
      </div>
    </DeferCreate>
  )
}

export const CharacterScoringSummary = memo(function CharacterScoringSummary({
  displayRelics,
  showcaseMetadata,
  source,
  compact,
  configType = ScoringConfigType.DPS,
}: {
  displayRelics: PreviewRelics,
  showcaseMetadata: ShowcaseMetadata,
  source: ShowcaseSource,
  compact: boolean,
  configType?: ScoringConfigType,
}) {
  const { t } = useTranslation('charactersTab')
  const isDps = configType === ScoringConfigType.DPS
  const isLeaderboard = source === ShowcaseSource.LEADERBOARD

  return (
    <DeferCreateProvider resetKey={isLeaderboard ? 0 : showcaseMetadata.characterId}>
      <div className={`${classes.rootContainer} ${compact ? classes.compact : ''}`}>
        {/* Grade ruler */}
        {!isLeaderboard && (
          <DeferCreate>
            <div style={{ display: 'flex', alignItems: 'center', flexDirection: 'column', gap: 5, width: '100%' }}>
              {isDps && !compact && <DPSScoreDisclaimer />}
              <div className={classes.mainTitle}>
                <ColorizedTitleWithInfo
                  text={t(($) => $.CharacterPreview.ScoringExplanation[configType])}
                  url={'https://github.com/fribbels/hsr-optimizer/blob/main/docs/guides/en/benchmarks.md'}
                  fontSize={compact ? SHOWCASE_ANALYSIS_HEADING_SIZE : undefined}
                  compact={compact}
                />
              </div>
              <DpsScoreGradeRuler configType={configType} compact={compact} />
            </div>
          </DeferCreate>
        )}

        {/* Substat and main stat upgrade tables */}
        {isDps && !isLeaderboard && (
          <>
            <UpgradeTableSection title={t(($) => $.CharacterPreview.SubstatUpgradeComparisons.Header)} compact={compact}>
              <DpsScoreSubstatUpgradesTable
                meta={showcaseMetadata.characterMetadata.scoringMetadata.simulation!}
                configType={configType}
                compact={compact}
              />
            </UpgradeTableSection>
            <UpgradeTableSection title={t(($) => $.CharacterPreview.SubstatUpgradeComparisons.MainStatHeader)} compact={compact}>
              <DpsScoreMainStatUpgradesTable
                meta={showcaseMetadata}
                relics={displayRelics}
                configType={configType}
                compact={compact}
              />
            </UpgradeTableSection>
          </>
        )}

        {!isLeaderboard && (
          <DeferCreate>
            <div className={classes.wideDetail}>
              <DpsScoreTeammateUpgradesTable configType={configType} compact={compact} />
            </div>
          </DeferCreate>
        )}

        {/* Relic rarity */}
        <DeferCreate>
          <div style={{ display: 'flex', gap: defaultGap, flexDirection: 'column', alignItems: 'center' }} className={classes.relicRaritySection}>
            {!isLeaderboard && (
              <ColorizedTitleWithInfo
                text={t(($) => $.CharacterPreview.BuildAnalysis.RelicRarityHeader)}
                url='https://github.com/fribbels/hsr-optimizer/blob/main/docs/guides/en/stat-score.md#estimated-tbp'
                fontSize={compact ? SHOWCASE_ANALYSIS_HEADING_SIZE : 24}
                compact={compact}
              />
            )}
            <EstimatedTbpRelicsDisplay
              displayRelics={displayRelics}
              showcaseMetadata={showcaseMetadata}
              compact={compact}
            />
          </div>
        </DeferCreate>

        {/* Simulated benchmarks */}
        {!isLeaderboard && <ScoringBenchmarksPanel configType={configType} compact={compact} />}

        {/* Buffs analysis */}
        {isDps && !isLeaderboard && (
          <DeferCreate>
            <WrappedBuffAnalysisDisplay t={t} configType={configType} compact={compact} />
          </DeferCreate>
        )}
      </div>
    </DeferCreateProvider>
  )
})

const WrappedBuffAnalysisDisplay = memo(function({ t, configType, compact }: {
  t: TFunction<'charactersTab', undefined>,
  configType: ScoringConfigType,
  compact: boolean,
}) {
  const preview = useSimPreview(configType)
  if (preview === null) return null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <div className={`${classes.sectionTitle} ${classes.combatBuffsTitle}`}>
        {preview.simForm.deprioritizeBuffs
          ? t(($) => $.CharacterPreview.BuildAnalysis.CombatBuffs.SubDpsHeader)
          : t(($) => $.CharacterPreview.BuildAnalysis.CombatBuffs.Header)}
      </div>
      <BuffsAnalysisDisplay
        originalSim={preview.originalSim}
        simulationForm={preview.simForm}
        showcase
        compact={compact}
      />
    </div>
  )
})
