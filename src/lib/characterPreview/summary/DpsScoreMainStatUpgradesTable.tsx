import {
  Table,
  Tooltip,
} from '@mantine/core'
import type { TFunction } from 'i18next'
import type {
  PreviewRelics,
  ShowcaseMetadata,
} from 'lib/characterPreview/characterPreviewController'
import styles from 'lib/characterPreview/summary/DpsScoreMainStatUpgradesTable.module.css'
import { useSimUpgrades } from 'lib/characterPreview/useSimScoringHooks'
import {
  type MainStatParts,
  type MainStats,
  Parts,
  PartsArray,
  type Sets,
  type StatsValues,
} from 'lib/constants/constants'
import { Stats } from 'lib/constants/constants'
import { iconSize } from 'lib/constants/constantsUi'
import { Assets } from 'lib/rendering/assets'
import type { SimulationScore } from 'lib/scoring/simScoringUtils'
import { setToId } from 'lib/sets/setConfigRegistry'
import type { SimulationStatUpgrade } from 'lib/simulations/scoringUpgrades'
import {
  arrowColor,
  arrowDirection,
} from 'lib/utils/displayUtils'
import {
  localeNumber_0,
  localeNumber_00,
} from 'lib/utils/i18nUtils'
import {
  type CSSProperties,
  memo,
  type ReactNode,
  useMemo,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { ScoringConfigType } from 'types/metadata'

export type ScoreUpgradeValues = {
  scorePercentUpgrade: number,
  scoreValueUpgrade: number,
  damagePercentUpgrade: number,
  damageValueUpgrade: number,
}

export type SharedScoreColumn = {
  key: keyof ScoreUpgradeValues,
  title: string,
  type: 'scoreUpgrade' | 'damageUpgrade',
  render: (values: ScoreUpgradeValues) => ReactNode,
}

/**
 * Desktop keeps upgrade rows in their initial order and slides each one by `shift` rows to its ranked position once the
 * upgrades resolve. Compact renders the rows already sorted instead, because wrapped labels can make row heights unequal.
 */
export function rankShiftStyle(shift: number): CSSProperties {
  return { transform: `translateY(${shift * 100}%)`, transition: 'transform ease-in-out 0.5s' }
}

// Let the table size each metric to the wider half of its translated heading.
// Without spaces, keep the browser's native line breaks (e.g. Japanese).
export function UpgradeMetricHeading({ title, compact }: { title: string, compact: boolean }) {
  if (!compact) return title
  const middle = title.length / 2
  const before = title.lastIndexOf(' ', middle)
  const after = title.indexOf(' ', Math.ceil(middle))
  const split = before < 0 || (after >= 0 && after - middle < middle - before) ? after : before
  if (split < 0) return title

  return (
    <>
      <span className={styles.headingLine}>{title.slice(0, split)}</span> <span className={styles.headingLine}>{title.slice(split + 1)}</span>
    </>
  )
}

export const DpsScoreMainStatUpgradesTable = memo(function DpsScoreMainStatUpgradesTable({ meta, relics, configType, compact }: {
  meta: ShowcaseMetadata,
  relics: PreviewRelics,
  configType: ScoringConfigType,
  compact: boolean,
}) {
  const { t: tCommon } = useTranslation(['common', 'charactersTab'])
  const { t } = useTranslation('charactersTab', { keyPrefix: 'CharacterPreview.SubstatUpgradeComparisons' })
  const resolvedScore = useSimUpgrades(configType)

  const sharedCols = useMemo(() => sharedScoreUpgradeColumns(t), [t])

  const { initialRows, sortedRows, sortedIndex } = useMemo(() => {
    const simMeta = meta.characterMetadata.scoringMetadata.simulation!
    const candidates: Array<{ part: MainStatParts, stat: MainStats }> = []
    for (const part of PartsArray) {
      if (part === Parts.Head || part === Parts.Hands) continue
      if (relics[part]?.main.stat === Stats.SPD) continue

      if (
        simMeta.errRopeEidolon != undefined
        && meta.characterEidolon >= simMeta.errRopeEidolon
        && relics[part]?.main.stat === Stats.ERR
      ) continue
      for (const stat of simMeta.parts[part] ?? []) {
        if (stat === relics[part]?.main.stat || stat === Stats.SPD) continue
        candidates.push({ part, stat })
      }
    }

    const upgrades = resolvedScore?.mainUpgrades ?? []
    const ranks = new Map(upgrades.map((upgrade, rank) => [`${upgrade.part}-${upgrade.stat}`, rank]))
    const rankOf = ({ part, stat }: { part: MainStatParts, stat: MainStats }) => ranks.get(`${part}-${stat}`) ?? upgrades.length
    const initialRows = candidates.map((candidate) => ({ ...candidate, key: `${candidate.part}-${candidate.stat}`, upgrade: upgrades.at(rankOf(candidate)) }))
    const sortedRows = [...initialRows].sort((a, b) => rankOf(a) - rankOf(b))
    const sortedIndex = new Map(sortedRows.map((row, index) => [row.key, index]))
    return { initialRows, sortedRows, sortedIndex }
  }, [meta, relics, resolvedScore])

  return (
    <Table
      className={`${styles.table} ${compact ? styles.compact : ''}`}
    >
      <Table.Thead>
        <Table.Tr>
          <Table.Th className={styles.headerCell}>{t(($) => $.MainStatUpgrade)}</Table.Th>
          {sharedCols.map((col) => (
            <Table.Th key={col.key} className={styles.centeredCell}>
              <UpgradeMetricHeading title={col.title} compact={compact} />
            </Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        <SetUpgradeRow sharedCols={sharedCols} configType={configType} />
        {(compact ? sortedRows : initialRows).map(({ key, part, stat, upgrade }, index) => {
          return (
            <Table.Tr key={key} style={compact ? undefined : rankShiftStyle((sortedIndex.get(key) ?? index) - index)}>
              <Table.Td className={styles.centeredCell}>
                <div style={{ display: 'flex', alignItems: 'center', gap: compact ? 3 : 5 }}>
                  <img src={Assets.getPart(part)} className={styles.partIcon} style={{ width: iconSize, height: iconSize }} />
                  <span>➔</span>
                  <img src={Assets.getStatIcon(stat)} style={{ width: iconSize, height: iconSize }} />
                  <span>{`${tCommon(($) => $.ShortReadableStats[stat])}`}</span>
                </div>
              </Table.Td>
              <SuspendedValues sharedCols={sharedCols} upgrade={upgrade} resolvedScore={resolvedScore} />
            </Table.Tr>
          )
        })}
      </Table.Tbody>
    </Table>
  )
})

const SuspendedValues = memo(function({ sharedCols, upgrade, resolvedScore }: {
  sharedCols: SharedScoreColumn[],
  upgrade: SimulationStatUpgrade | undefined,
  resolvedScore: SimulationScore | null,
}) {
  const data = resolvedScore && upgrade ? sharedSimResultComparator(resolvedScore, upgrade) : null

  return sharedCols.map((col) => (
    <Table.Td key={col.key} className={styles.centeredCell}>
      {data && col.render(data)}
    </Table.Td>
  ))
})

const SetUpgradeRow = memo(function({ sharedCols, configType }: { sharedCols: SharedScoreColumn[], configType: ScoringConfigType }) {
  const result = useSimUpgrades(configType)

  const setUpgrade = result?.setUpgrades[0]

  if (!result || !setUpgrade) return null
  if ((setUpgrade.percent ?? 0) - result.percent <= 0.001) return null

  const upgrade = sharedSimResultComparator(result, setUpgrade)

  const { simRelicSet1, simRelicSet2, simOrnamentSet } = setUpgrade.simulation.request

  return (
    <Table.Tr key='setUpgrade'>
      <Table.Td className={styles.centeredCell}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 3, paddingLeft: 4 }}>
          {simRelicSet1 === simRelicSet2
            ? <RelicDoubleImageWithTooltip name={simRelicSet1} height={iconSize} width={iconSize} />
            : (
              <>
                <RelicImageWithTooltip name={simRelicSet1} height={iconSize} width={iconSize} />
                <RelicImageWithTooltip name={simRelicSet2} height={iconSize} width={iconSize} />
              </>
            )}
          <span></span>
          <RelicImageWithTooltip name={simOrnamentSet} height={iconSize} width={iconSize} />
        </div>
      </Table.Td>
      {sharedCols.map((col) => (
        <Table.Td key={col.key} className={styles.centeredCell}>
          {col.render(upgrade)}
        </Table.Td>
      ))}
    </Table.Tr>
  )
})

function RelicDoubleImageWithTooltip({ name, width, height }: { name: Sets, height: number, width: number }) {
  const id = setToId[name]
  const { t } = useTranslation('gameData', { keyPrefix: 'RelicSets' })
  return (
    <Tooltip label={t(($) => $[id].Name)}>
      <div style={{ display: 'flex', gap: 3 }}>
        <img src={Assets.getSetImage(name)} style={{ width, height }} />
        <img src={Assets.getSetImage(name)} style={{ width, height }} />
      </div>
    </Tooltip>
  )
}

function RelicImageWithTooltip({ name, width, height }: { name: Sets, height: number, width: number }) {
  const id = setToId[name]
  const { t } = useTranslation('gameData', { keyPrefix: 'RelicSets' })
  return (
    <Tooltip label={t(($) => $[id].Name)}>
      <img src={Assets.getSetImage(name)} style={{ width, height }} />
    </Tooltip>
  )
}

export function sharedSimResultComparator(simScore: SimulationScore, upgrade: SimulationStatUpgrade): ScoreUpgradeValues {
  // Cleans up floating point error ranges within 1.0f
  const scoreDiff = upgrade.simulationResult.simScore - simScore.originalSimScore
  const adjustedScoreDiff = Math.abs(scoreDiff) < 1 ? 0 : scoreDiff

  const percentDiff = upgrade.percent! - simScore.percent
  const adjustedPercentDiff = Math.abs(percentDiff) < 0.0001 ? 0 : percentDiff

  return {
    scorePercentUpgrade: adjustedPercentDiff * 100,
    scoreValueUpgrade: upgrade.percent! * 100,
    damagePercentUpgrade: simScore.originalSimScore === 0 ? 0 : adjustedScoreDiff / simScore.originalSimScore * 100,
    damageValueUpgrade: adjustedScoreDiff,
  }
}

export function sharedScoreUpgradeColumns(t: TFunction<'charactersTab', 'CharacterPreview.SubstatUpgradeComparisons'>): SharedScoreColumn[] {
  return [
    {
      key: 'damagePercentUpgrade',
      title: t(($) => $.ComboDmgPercentUpgrade), // Combo DMG Δ %
      type: 'damageUpgrade',
      render: ({ damagePercentUpgrade: n }) => (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
          <Arrow up={n >= 0} />
          {` ${localeNumber_00(n)}%`}
        </div>
      ),
    },
    {
      key: 'scorePercentUpgrade',
      title: t(($) => $.DpsScorePercentUpgrade), // DPS Score Δ %
      type: 'scoreUpgrade',
      render: ({ scorePercentUpgrade: n }) => (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
          <Arrow up={n >= 0} />
          {` ${localeNumber_00(n)}%`}
        </div>
      ),
    },
    {
      key: 'damageValueUpgrade',
      title: t(($) => $.ComboDmgUpgrade), // Combo DMG Δ
      type: 'damageUpgrade',
      render: ({ damageValueUpgrade: n }) => localeNumber_0(n),
    },
    {
      key: 'scoreValueUpgrade',
      title: t(($) => $.UpgradedDpsScore), // Upgraded DPS Score
      type: 'scoreUpgrade',
      render: ({ scoreValueUpgrade: n }) => `${localeNumber_0(Math.max(0, n))}%`,
    },
  ]
}

function Arrow({ up }: { up: boolean }) {
  return (
    <span className={styles.arrowText} style={{ color: arrowColor(up) }}>
      {arrowDirection(up)}
    </span>
  )
}

export function isStatWithoutScoreUpgrade(stat?: StatsValues) {
  return stat === Stats.SPD
}
