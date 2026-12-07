import { Table } from '@mantine/core'
import {
  isStatWithoutScoreUpgrade,
  type SharedScoreColumn,
  sharedScoreUpgradeColumns,
  sharedSimResultComparator,
} from 'lib/characterPreview/summary/DpsScoreMainStatUpgradesTable'
import layoutStyles from 'lib/characterPreview/summary/DpsScoreMainStatUpgradesTable.module.css'
import styles from 'lib/characterPreview/summary/DpsScoreSubstatUpgradesTable.module.css'
import { useSimUpgrades } from 'lib/characterPreview/useSimScoringHooks'
import type { SubStats } from 'lib/constants/constants'
import { iconSize } from 'lib/constants/constantsUi'
import { Assets } from 'lib/rendering/assets'
import { type SimulationScore } from 'lib/scoring/simScoringUtils'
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

  const { orderedStats, upgradeByStatMap } = useMemo(() => {
    const upgradeByStatMap = new Map<SubStats, SimulationScore['substatUpgrades'][number]>()
    const ranks = new Map<SubStats, number>()
    const upgrades = resolvedScore?.substatUpgrades ?? []
    for (const [rank, upgrade] of upgrades.entries()) {
      if (!upgrade.stat) continue
      const stat = upgrade.stat as SubStats
      upgradeByStatMap.set(stat, upgrade)
      ranks.set(stat, rank)
    }
    const orderedStats = [...meta.substats].sort((a, b) => (ranks.get(a) ?? upgrades.length) - (ranks.get(b) ?? upgrades.length))
    return { orderedStats, upgradeByStatMap }
  }, [meta.substats, resolvedScore])

  return (
    <Table
      className={`${layoutStyles.table} ${styles.table} ${compact ? layoutStyles.compact : ''}`}
    >
      <Table.Thead>
        <Table.Tr>
          <Table.Th className={styles.headerCell}>{t(($) => $.SubStatUpgrade)}</Table.Th>
          {sharedCols.map((col) => (
            <Table.Th key={col.key} className={styles.centeredCell}>
              <span className={layoutStyles.metricHeading}>{col.title}</span>
            </Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {orderedStats.map((stat) => (
          <Table.Tr key={stat}>
            <Table.Td className={styles.centeredCell}>
              <div style={{ display: 'flex' }}>
                <img src={Assets.getStatIcon(stat)} className={styles.statIcon} style={{ width: iconSize, height: iconSize }} />
                <span className={styles.statLabel}>
                  {t(($) => $.AddedRoll, {
                    stat: tCommon(($) => $[stat]),
                  })}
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
  upgradeByStatMap: Map<SubStats, SimulationScore['substatUpgrades'][number]>,
  sharedCols: SharedScoreColumn[],
}) {
  const upgrade = upgradeByStatMap.get(stat)
  const data = resolvedScore && upgrade ? sharedSimResultComparator(resolvedScore, upgrade) : null

  return sharedCols.map((col) => {
    if (isStatWithoutScoreUpgrade(stat) && col.type === 'scoreUpgrade') {
      return (
        <Table.Td key={col.key} className={styles.centeredCell}>
          ?
        </Table.Td>
      )
    }

    return (
      <Table.Td key={col.key} className={styles.centeredCell}>
        {data && col.render(data, stat)}
      </Table.Td>
    )
  })
})
