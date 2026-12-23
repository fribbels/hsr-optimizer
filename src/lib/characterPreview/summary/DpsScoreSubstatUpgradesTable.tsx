import { Table } from '@mantine/core'
import {
  isStatWithoutScoreUpgrade,
  rankShiftStyle,
  type SharedScoreColumn,
  sharedScoreUpgradeColumns,
  sharedSimResultComparator,
  UpgradeMetricHeading,
} from 'lib/characterPreview/summary/DpsScoreMainStatUpgradesTable'
import upgradeTableStyles from 'lib/characterPreview/summary/DpsScoreMainStatUpgradesTable.module.css'
import styles from 'lib/characterPreview/summary/DpsScoreSubstatUpgradesTable.module.css'
import { useSimUpgrades } from 'lib/characterPreview/useSimScoringHooks'
import type { SubStats } from 'lib/constants/constants'
import { iconSize } from 'lib/constants/constantsUi'
import { Assets } from 'lib/rendering/assets'
import { type SimulationScore } from 'lib/scoring/simScoringUtils'
import type { SimulationStatUpgrade } from 'lib/simulations/scoringUpgrades'
import {
  memo,
  useMemo,
} from 'react'
import { useTranslation } from 'react-i18next'
import type {
  ScoringConfigType,
  SimulationMetadata,
} from 'types/metadata'

export const DpsScoreSubstatUpgradesTable = memo(function({ meta, configType, compact }: {
  meta: SimulationMetadata,
  configType: ScoringConfigType,
  compact: boolean,
}) {
  const resolvedScore = useSimUpgrades(configType)
  const { t } = useTranslation('charactersTab', { keyPrefix: 'CharacterPreview.SubstatUpgradeComparisons' })
  const sharedCols = useMemo(() => sharedScoreUpgradeColumns(t), [t])
  const { t: tCommon } = useTranslation('common', { keyPrefix: 'ShortSpacedStats' })

  function addedRollLabel(stat: SubStats) {
    const name = tCommon(($) => $[stat])
    const label = t(($) => $.AddedRoll, { stat: name })
    // Some translations omit the stat placeholder, leaving every roll with the same label.
    return label.includes(name) ? label : `${label} ${name}`
  }

  const { orderedStats, sortedIndex, upgradeByStatMap } = useMemo(() => {
    const upgradeByStatMap = new Map<SubStats, SimulationStatUpgrade>()
    const ranks = new Map<SubStats, number>()
    const upgrades = resolvedScore?.substatUpgrades ?? []
    for (const [rank, upgrade] of upgrades.entries()) {
      if (!upgrade.stat) continue
      const stat = upgrade.stat as SubStats
      upgradeByStatMap.set(stat, upgrade)
      ranks.set(stat, rank)
    }
    const rankOf = (stat: SubStats) => ranks.get(stat) ?? upgrades.length
    const orderedStats = [...meta.substats].sort((a, b) => rankOf(a) - rankOf(b))
    const sortedIndex = new Map(orderedStats.map((stat, index) => [stat, index]))
    return { orderedStats, sortedIndex, upgradeByStatMap }
  }, [meta.substats, resolvedScore])

  return (
    <Table
      className={`${upgradeTableStyles.table} ${compact ? upgradeTableStyles.compact : ''}`}
    >
      <Table.Thead>
        <Table.Tr>
          <Table.Th className={upgradeTableStyles.headerCell}>{t(($) => $.SubStatUpgrade)}</Table.Th>
          {sharedCols.map((col) => (
            <Table.Th key={col.key} className={upgradeTableStyles.centeredCell}>
              <UpgradeMetricHeading title={col.title} compact={compact} />
            </Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {(compact ? orderedStats : meta.substats).map((stat, index) => (
          <Table.Tr key={stat} style={compact ? undefined : rankShiftStyle((sortedIndex.get(stat) ?? index) - index)}>
            <Table.Td className={upgradeTableStyles.centeredCell}>
              <div style={{ display: 'flex' }}>
                <img src={Assets.getStatIcon(stat)} className={styles.statIcon} style={{ width: iconSize, height: iconSize }} />
                <span className={compact ? undefined : styles.statLabel}>
                  {addedRollLabel(stat)}
                </span>
              </div>
            </Table.Td>
            <SuspendedValues stat={stat} resolvedScore={resolvedScore} upgradeByStatMap={upgradeByStatMap} sharedCols={sharedCols} />
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
})

const SuspendedValues = memo(function({ stat, resolvedScore, upgradeByStatMap, sharedCols }: {
  stat: SubStats,
  resolvedScore: SimulationScore | null,
  upgradeByStatMap: Map<SubStats, SimulationStatUpgrade>,
  sharedCols: SharedScoreColumn[],
}) {
  const upgrade = upgradeByStatMap.get(stat)
  const data = resolvedScore && upgrade ? sharedSimResultComparator(resolvedScore, upgrade) : null

  return sharedCols.map((col) => {
    if (isStatWithoutScoreUpgrade(stat) && col.type === 'scoreUpgrade') {
      return (
        <Table.Td key={col.key} className={upgradeTableStyles.centeredCell}>
          ?
        </Table.Td>
      )
    }

    return (
      <Table.Td key={col.key} className={upgradeTableStyles.centeredCell}>
        {data && col.render(data)}
      </Table.Td>
    )
  })
})
