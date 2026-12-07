import { rem } from '@mantine/core'
import { useSimUpgrades } from 'lib/characterPreview/useSimScoringHooks'
import { defaultGap } from 'lib/constants/constantsUi'
import { TeammateUpgrades } from 'lib/tabs/tabOptimizer/analysis/TeammateUpgrades'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import type { ScoringConfigType } from 'types/metadata'

export const DpsScoreTeammateUpgradesTable = memo(function DpsScoreTeammateUpgradesTable({ configType, compact }: {
  configType: ScoringConfigType,
  compact: boolean,
}) {
  const { t } = useTranslation('charactersTab')
  const result = useSimUpgrades(configType)

  if (!result) return null

  return (
    <div style={{ display: 'flex', gap: defaultGap, flexDirection: 'column', width: '100%', alignItems: 'center' }}>
      <div
        style={{
          fontSize: compact ? 'var(--showcase-analysis-heading-size, var(--mantine-font-size-lg))' : rem(24),
          fontWeight: 500,
          color: 'var(--text-secondary)',
          textAlign: 'center',
        }}
      >
        {t(($) => $.CharacterPreview.SubstatUpgradeComparisons.TeammatesHeader)}
      </div>
      <TeammateUpgrades
        groupedUpgrades={result.teammateOrnamentUpgradeResults}
        baseSimScore={result.originalSimScore}
        variant='characters'
        compact={compact}
      />
    </div>
  )
})
