import {
  SegmentedControl,
  Stack,
  Text,
} from '@mantine/core'
import { CharacterScoringSummary } from 'lib/characterPreview/buildAnalysis/CharacterScoringSummary'
import { ShowcaseSource } from 'lib/characterPreview/CharacterPreviewComponents'
import type {
  PreviewRelics,
  ShowcaseMetadata,
} from 'lib/characterPreview/characterPreviewController'
import { editShowcasePreferences } from 'lib/characterPreview/customization/showcaseCustomizationController'
import styles from 'lib/characterPreview/scoring/ShowcaseBuildAnalysis.module.css'
import { buildShowcaseScoringOptions } from 'lib/characterPreview/scoring/showcaseScoringOrder'
import sectionStyles from 'lib/characterPreview/ShowcaseSection.module.css'
import { EstimatedTbpRelicsDisplay } from 'lib/characterPreview/summary/EstimatedTbpRelicsDisplay'
import {
  configTypeForScoringType,
  isSimScoreMode,
  SCORING_CONFIG_REGISTRY,
  ScoringType,
} from 'lib/scoring/scoringConfig'
import { ColorizedTitleWithInfo } from 'lib/ui/ColorizedLink'
import {
  memo,
  useCallback,
  useMemo,
} from 'react'
import { useTranslation } from 'react-i18next'

import type { ScoringConfigType } from 'types/metadata'

interface ShowcaseBuildAnalysisProps {
  scoringType: ScoringType
  showcaseScoringOrder: readonly ScoringType[]
  showcaseMetadata: ShowcaseMetadata
  displayRelics: PreviewRelics
  source: ShowcaseSource
  activeConfigType: ScoringConfigType | undefined
  compact?: boolean
}

export const ShowcaseBuildAnalysis = memo(function ShowcaseBuildAnalysis({
  scoringType,
  showcaseScoringOrder,
  showcaseMetadata,
  displayRelics,
  source,
  activeConfigType,
  compact = false,
}: ShowcaseBuildAnalysisProps) {
  const { t } = useTranslation(['charactersTab', 'modals', 'common'])
  const { t: tShowcase } = useTranslation('relicScorerTab')

  const hasAnySimulation = showcaseScoringOrder.some(isSimScoreMode)

  const segmentData = useMemo(() =>
    buildShowcaseScoringOptions(
      showcaseScoringOrder,
      (optionScoringType) => {
        const configType = configTypeForScoringType(optionScoringType)
        if (configType != null) {
          const entry = SCORING_CONFIG_REGISTRY[configType]
          return t(($) => $.CharacterPreview.AlgorithmSlider.Labels[entry.configType])
        }

        return optionScoringType === ScoringType.SUBSTAT_SCORE
          ? t(($) => $.CharacterPreview.AlgorithmSlider.Labels.StatScore)
          : t(($) => $.CharacterPreview.AlgorithmSlider.Labels.NoneScore)
      },
    ), [showcaseScoringOrder, t])
  const segmentKey = segmentData.map((option) => option.value).join(',')
  const scoringModeLabel = tShowcase(($) => $.MobileCard.ScoringMode)

  const characterId = showcaseMetadata.characterId
  const handleScoringTypeChange = useCallback((selection: string) => {
    editShowcasePreferences(characterId, { scoringType: Number(selection) })
  }, [characterId])

  return (
    <div
      className={compact ? sectionStyles.section : undefined}
      style={{ display: 'flex', flexDirection: 'column', minHeight: compact ? undefined : 1000 }}
    >
      {compact && <h2 className={sectionStyles.heading}>{tShowcase(($) => $.MobileCard.Analysis)}</h2>}
      {compact && (
        <Stack gap={4} mb='sm'>
          <Text size='sm' fw={500}>{scoringModeLabel}</Text>
          <SegmentedControl
            key={segmentKey}
            orientation='vertical'
            size='sm'
            fullWidth
            withItemsBorders
            classNames={{ control: styles.scoringModeControl }}
            aria-label={scoringModeLabel}
            value={String(scoringType)}
            onChange={handleScoringTypeChange}
            data={segmentData}
          />
        </Stack>
      )}
      {!compact && source !== ShowcaseSource.LEADERBOARD && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              borderRadius: 6,
              height: 40,
              marginTop: 10,
              marginBottom: 10,
              backgroundColor: 'color-mix(in srgb, var(--layer-0) 52%, transparent)',
              alignItems: 'center',
            }}
          >
            <SegmentedControl
              key={segmentKey}
              size='sm'
              styles={{ control: { width: 165 } }}
              onChange={handleScoringTypeChange}
              value={String(scoringType)}
              data={segmentData}
            />
          </div>
        </div>
      )}
      {isSimScoreMode(scoringType) && activeConfigType != null && (
        <CharacterScoringSummary
          displayRelics={displayRelics}
          showcaseMetadata={showcaseMetadata}
          source={source}
          compact={compact}
          configType={activeConfigType}
        />
      )}
      {(scoringType === ScoringType.SUBSTAT_SCORE || scoringType === ScoringType.NONE || !hasAnySimulation)
        && (
          <StatScoringSummary
            displayRelics={displayRelics}
            showcaseMetadata={showcaseMetadata}
            compact={compact}
          />
        )}
    </div>
  )
})

function StatScoringSummary({ displayRelics, showcaseMetadata, compact }: {
  displayRelics: PreviewRelics,
  showcaseMetadata: ShowcaseMetadata,
  compact: boolean,
}) {
  const { t } = useTranslation('charactersTab', { keyPrefix: 'CharacterPreview.EST-TBP' })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <ColorizedTitleWithInfo
        text={'Substat Rolls Analysis' /* Hardcoded — label still in flux, skip i18n for now */}
        url='https://github.com/fribbels/hsr-optimizer/blob/main/docs/guides/en/stat-score.md'
        compact={compact}
      />
      <EstimatedTbpRelicsDisplay
        displayRelics={displayRelics}
        showcaseMetadata={showcaseMetadata}
        compact={compact}
      />
    </div>
  )
}
