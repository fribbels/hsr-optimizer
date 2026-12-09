import {
  ABILITY_COLORS,
  DAMAGE_TAG_ENTRIES,
} from 'lib/characterPreview/buffsAnalysis/abilityColors'
import {
  FilterChangeContext,
  FilterContext,
} from 'lib/characterPreview/buffsAnalysis/buffsAnalysisContext'
import styles from 'lib/characterPreview/buffsAnalysis/buffsAnalysisStyles.module.css'
import {
  formatBuffValue,
  getPrimaryDamageTagColor,
  getStatConfig,
  renderPill,
  translatedBuffLabel,
} from 'lib/characterPreview/buffsAnalysis/buffUtils'
import { buffMatchesFilter } from 'lib/characterPreview/buffsAnalysis/FilterBar'
import type { Buff } from 'lib/optimization/basicStatsArray'
import {
  BUFF_ABILITY,
  BUFF_TYPE,
} from 'lib/optimization/buffSource'
import type { ReactElement } from 'react'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'

// Hex alpha suffix for the row tint: 15 of 255, about 6%.
const ROW_TINT_ALPHA = '0f'

export function BuffRow({ buff }: { buff: Buff }) {
  const activeFilter = useContext(FilterContext)
  const dimmed = !buffMatchesFilter(buff, activeFilter)

  const { t: tOptimizerTab } = useTranslation('optimizerTab', { keyPrefix: 'ExpandedDataPanel.BuffsAnalysisDisplay' })
  const { t: tGameData } = useTranslation('gameData')

  const stat = buff.stat
  const config = getStatConfig(stat)
  const percent = !config?.flat
  const bool = config?.bool
  const statLabel = translatedBuffLabel(buff)

  let sourceLabel: string
  const source = buff.source
  switch (source.buffType) {
    case BUFF_TYPE.CHARACTER:
      if (source.ability === BUFF_ABILITY.CYRENE_ODE_TO) {
        sourceLabel = tGameData(($) => $.Characters[1415].Name)
      } else {
        sourceLabel = tOptimizerTab(($) => $.Sources[source.ability])
      }
      break
    case BUFF_TYPE.LIGHTCONE:
      sourceLabel = tOptimizerTab(($) => $.Sources.LightCone)
      break
    case BUFF_TYPE.SETS:
      sourceLabel = tOptimizerTab(($) => $.Sources.Set)
      break
    default:
      sourceLabel = source.label
  }

  const value = bool
    ? tOptimizerTab(($) => $.Values[buff.value ? 'BoolTrue' : 'BoolFalse'])
    : formatBuffValue(buff.value, percent)

  let rowBackground: string | undefined
  const tintColor = getPrimaryDamageTagColor(buff.damageTags)
  if (tintColor !== 'transparent') {
    const c = `${tintColor}${ROW_TINT_ALPHA}`
    const c0 = `${tintColor}00`

    rowBackground = `linear-gradient(to right, ${c0} 0px, ${c} 5px, ${c} calc(100% - 5px), ${c0} 100%)`
  }

  return (
    <div className={styles.row} style={{ background: rowBackground, opacity: dimmed ? 0.15 : 1 }}>
      <span className={styles.value}>{value}</span>

      <span className={`${styles.statName} ${styles.label}`}>
        {statLabel}
      </span>

      <DamageTagPills damageTags={buff.damageTags} />

      <span className={`${styles.source} ${styles.label}`} style={{ textAlign: 'end' }}>
        {sourceLabel}
      </span>
    </div>
  )
}

function DamageTagPills({ damageTags }: { damageTags?: number }) {
  const { t } = useTranslation('optimizerTab', { keyPrefix: 'ExpandedDataPanel.DamageTags' })
  const onFilterChange = useContext(FilterChangeContext)
  const selectedFilter = useContext(FilterContext)

  const className = `${styles.tags} ${styles.wrappingTags}`
  if (damageTags == null) {
    return (
      <div className={className}>
        {renderPill('ALL', ABILITY_COLORS.ALL, t(($) => $.ALL), { onClick: () => onFilterChange?.(null) })}
      </div>
    )
  }

  const pills: ReactElement[] = []
  for (const entry of DAMAGE_TAG_ENTRIES) {
    if ((damageTags & entry.tag) !== 0) {
      const active = selectedFilter != null && (entry.tag & selectedFilter) !== 0
      pills.push(renderPill(
        String(entry.tag),
        entry.color,
        t(($) => $[entry.key]),
        {
          onClick: () => onFilterChange?.(entry.tag),
          active,
        },
      ))
    }
  }

  if (pills.length === 0) return null
  return <div className={className}>{pills}</div>
}
