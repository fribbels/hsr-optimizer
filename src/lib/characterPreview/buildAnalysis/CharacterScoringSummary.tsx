import type { TFunction } from 'i18next'
import {
  BuffDisplaySize,
  BuffsAnalysisDisplay,
} from 'lib/characterPreview/buildAnalysis/BuffsAnalysisDisplay'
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
import {
  useScoringPipeline,
  useSimPreview,
} from 'lib/characterPreview/useSimScoringHooks'
import { ElementToDamage } from 'lib/constants/constants'
import { defaultGap } from 'lib/constants/constantsUi'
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
      <span className={classes.dataLabel}>{props.label}</span>
      <span className={classes.dataValue}>{show && formatted}</span>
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
      <span className={classes.dataLabel}>{props.label}</span>
      <span className={classes.dataValue}>{value}</span>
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

  const title = <div className={classes.sectionTitle}>{t(($) => $.CharacterPreview.BuildAnalysis.SimulatedBenchmarks)}</div>
  const summary = (
    <DeferCreate key='summary'>
      <div className={classes.benchmarkSummary}>
        {!compact && title}
        <BenchmarkDefaultLayout configType={configType} />
      </div>
    </DeferCreate>
  )
  const comparison = (
    <Fragment key='comparison'>
      {compact && title}
      <div
        className={classes.benchmarkViewport}
        role={compact ? 'region' : undefined}
        aria-label={compact ? tShowcase(($) => $.MobileCard.BenchmarkComparison) : undefined}
        tabIndex={compact ? 0 : undefined}
      >
        <DeferCreate>
          <ScoringColumnsSection configType={configType} compact={compact} />
        </DeferCreate>
      </div>
    </Fragment>
  )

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

function ScoringColumnsSection({ configType, compact }: { configType: ScoringConfigType, compact: boolean }) {
  const characterMetadata = useSimPreview(configType)?.characterMetadata
  const characterId = characterMetadata?.id
  const columnsRef = useRef<HTMLDivElement>(null)
  const characterColumnRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const viewport = columnsRef.current?.parentElement
    const character = characterColumnRef.current
    if (!compact || !viewport || !character) return

    let centeredScrollLeft: number | undefined
    const centerCharacter = () => {
      if (!viewport.clientWidth) return
      if (centeredScrollLeft !== undefined && viewport.scrollLeft !== centeredScrollLeft) {
        observer.disconnect()
        return
      }

      const card = character.getBoundingClientRect()
      const viewportLeft = viewport.getBoundingClientRect().left
      viewport.scrollLeft += card.left + card.width / 2 - viewportLeft - viewport.clientWidth / 2
      centeredScrollLeft = viewport.scrollLeft
    }

    const observer = new ResizeObserver(centerCharacter)
    centerCharacter()
    observer.observe(viewport)
    observer.observe(character)
    if (character.previousElementSibling) observer.observe(character.previousElementSibling)
    return () => observer.disconnect()
  }, [characterId, compact, configType])

  if (!characterMetadata || !characterId) return null
  const elementalDmgValue = ElementToDamage[characterMetadata.element]
  const element = characterMetadata.element

  return (
    <div className={classes.scoringColumns} ref={columnsRef}>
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

export const CharacterScoringSummary = memo(function CharacterScoringSummary({
  displayRelics,
  showcaseMetadata,
  source,
  compact = false,
  configType = ScoringConfigType.DPS,
}: {
  displayRelics: PreviewRelics,
  showcaseMetadata: ShowcaseMetadata,
  source: ShowcaseSource,
  compact?: boolean,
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
                  compact={compact}
                />
              </div>
              <DpsScoreGradeRuler configType={configType} compact={compact} />
            </div>
          </DeferCreate>
        )}

        {/* Substat upgrade table */}
        {isDps && !isLeaderboard && (
          <DeferCreate>
            <div style={{ display: 'flex', gap: defaultGap, flexDirection: 'column', width: '100%', alignItems: 'center' }}>
              <div className={classes.sectionTitle}>
                {t(($) => $.CharacterPreview.SubstatUpgradeComparisons.Header)}
              </div>
              <div className={classes.wideDetail} tabIndex={compact ? 0 : undefined}>
                <DpsScoreSubstatUpgradesTable
                  meta={showcaseMetadata.characterMetadata.scoringMetadata.simulation!}
                  configType={configType}
                  compact={compact}
                />
              </div>
            </div>
          </DeferCreate>
        )}

        {/* Main stat upgrade table */}
        {isDps && !isLeaderboard && (
          <DeferCreate>
            <div style={{ display: 'flex', gap: defaultGap, flexDirection: 'column', width: '100%', alignItems: 'center' }}>
              <div className={classes.sectionTitle}>
                {t(($) => $.CharacterPreview.SubstatUpgradeComparisons.MainStatHeader)}
              </div>
              <div className={classes.wideDetail} tabIndex={compact ? 0 : undefined}>
                <DpsScoreMainStatUpgradesTable
                  meta={showcaseMetadata}
                  relics={displayRelics}
                  configType={configType}
                  compact={compact}
                />
              </div>
            </div>
          </DeferCreate>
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
                fontSize={24}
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
        size={BuffDisplaySize.LARGE}
        compact={compact}
        twoColumn={!compact}
      />
    </div>
  )
})
