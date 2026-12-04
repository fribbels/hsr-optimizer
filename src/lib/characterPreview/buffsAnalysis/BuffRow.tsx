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
  getSourceLabelStyle,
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
import { type CharacterId } from 'types/character'
import { type UniqueAbilityOwner } from 'types/uniqueAbility'

export function BuffRow({ buff, isLast, id }: { buff: Buff, isLast: boolean, id: CharacterId | 'Default' }) {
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
        const ability = source.ability
        if (ability === BUFF_ABILITY.UNIQUE) {
          sourceLabel = tOptimizerTab(($) => $.Sources.Unique[source.id as UniqueAbilityOwner], {
            defaultValue: tOptimizerTab(($) => $.Sources.Unique.Default),
          })
        } else {
          sourceLabel = tOptimizerTab(($) => $.Sources[ability])
        }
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
        padding: `0 ${options.rowPaddingX}px`,
        height: options.rowHeight,
        lineHeight: `${options.rowHeight}px`,
        borderBottom: borderBottomStyle,
        background: rowBackground,
        opacity: dimmed ? 0.15 : 1,
      }}
    >
      <span style={{ minWidth: 60, textWrap: 'nowrap', fontSize: options.fontSize }}>{value}</span>

      <span style={{ minWidth: 150, ...ellipsisStyle(options.fontSize) }}>
        {statLabel}
      </span>

      <DamageTagPills damageTags={buff.damageTags} id={id} />

      <span
        style={{
          ...getSourceLabelStyle(options),
          textAlign: 'end',
          ...ellipsisStyle(options.fontSize),
        }}
      >
        {sourceLabel}
      </span>
    </div>
  )
}

function DamageTagPills({ damageTags, id }: { damageTags?: number, id: CharacterId | 'Default' }) {
  const { t } = useTranslation('optimizerTab', { keyPrefix: 'ExpandedDataPanel.DamageTags' })
  const onFilterChange = useContext(FilterChangeContext)
  const selectedFilter = useContext(FilterContext)

  if (damageTags == null) {
    return (
      <div style={{ display: 'flex', gap: 2, flexWrap: 'wrap', flexShrink: 0 }}>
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
        t(($) =>
          entry.key === 'UNIQUE'
            ? $[entry.key][id as UniqueAbilityOwner]
            : $[entry.key]
        ),
        {
          onClick: () => onFilterChange?.(entry.tag),
          active,
        },
      ))
    }
  }

  if (pills.length === 0) return null
  return <div style={{ display: 'flex', gap: 2, flexWrap: 'wrap', flexShrink: 0 }}>{pills}</div>
}
