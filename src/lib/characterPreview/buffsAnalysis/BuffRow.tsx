import {
  ABILITY_COLORS,
  DAMAGE_TAG_ENTRIES,
} from 'lib/characterPreview/buffsAnalysis/abilityColors'
import {
  formatBuffValue,
  getPrimaryDamageTagColor,
  getStatConfig,
  renderPill,
  translatedBuffLabel,
} from 'lib/characterPreview/buffsAnalysis/buffUtils'
import {
  DesignContext,
  ellipsisStyle,
  FilterChangeContext,
  FilterContext,
  getRowBaseStyle,
  getSourceLabelStyle,
  getValueStyle,
} from 'lib/characterPreview/buffsAnalysis/designContext'
import { buffMatchesFilter } from 'lib/characterPreview/buffsAnalysis/FilterBar'
import type { Buff } from 'lib/optimization/basicStatsArray'
import {
  BUFF_ABILITY,
  BUFF_TYPE,
} from 'lib/optimization/buffSource'
import type { ReactElement } from 'react'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'

export function BuffRow({ buff, isLast }: { buff: Buff, isLast: boolean }) {
  const options = useContext(DesignContext)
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
    const hex = Math.round(options.tintIntensity).toString(16).padStart(2, '0')
    const c = `${tintColor}${hex}`
    const c0 = `${tintColor}00`

    rowBackground = `linear-gradient(to right, ${c0} 0px, ${c} 5px, ${c} calc(100% - 5px), ${c0} 100%)`
  }

  const borderBottomStyle = isLast ? undefined : `1px solid ${options.borderColor}`

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        ...getRowBaseStyle(options),
        borderBottom: borderBottomStyle,
        background: rowBackground,
        opacity: dimmed ? 0.15 : 1,
      }}
    >
      <span style={getValueStyle(options)}>{value}</span>

      <span style={{ minWidth: options.compact ? 0 : 150, ...ellipsisStyle(options.fontSize, options.compact) }}>
        {statLabel}
      </span>

      <DamageTagPills damageTags={buff.damageTags} />

      <span
        style={{
          ...getSourceLabelStyle(options),
          textAlign: 'end',
          ...ellipsisStyle(options.fontSize, options.compact),
        }}
      >
        {sourceLabel}
      </span>
    </div>
  )
}

function DamageTagPills({ damageTags }: { damageTags?: number }) {
  const { compact } = useContext(DesignContext)
  const { t } = useTranslation('optimizerTab', { keyPrefix: 'ExpandedDataPanel.DamageTags' })
  const onFilterChange = useContext(FilterChangeContext)
  const selectedFilter = useContext(FilterContext)

  const layoutStyle = { display: 'flex', gap: 2, flexWrap: 'wrap', flexShrink: compact ? 1 : 0 } as const
  if (damageTags == null) {
    return (
      <div style={layoutStyle}>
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
  return <div style={layoutStyle}>{pills}</div>
}
