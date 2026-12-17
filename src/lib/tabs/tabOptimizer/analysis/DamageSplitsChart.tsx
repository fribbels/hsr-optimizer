import { Divider } from '@mantine/core'
import { type TFunction } from 'i18next'
import { RECHARTS_TOOLTIP_WRAPPER_STYLE } from 'lib/constants/constantsUi'
import {
  chartColor,
  decodeDamageTypeLabel,
  getDamageTypeColor,
} from 'lib/tabs/tabOptimizer/analysis/damageSplitsExtractor'
import type { DamageSplitEntry } from 'lib/tabs/tabOptimizer/analysis/damageSplitsExtractor'
import {
  localeNumberComma,
  renderThousandsK,
} from 'lib/utils/i18nUtils'
import type { ReactElement } from 'react'
import {
  type CSSProperties,
  Fragment,
  useMemo,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { LabelProps } from 'recharts'
import {
  Bar,
  BarChart,
  LabelList,
  Text,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

type TooltipPayloadEntry = {
  dataKey?: string | number,
  value?: number,
  name?: string,
  color?: string,
}

const TOOLTIP_STYLE: CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
  background: 'var(--layer-3)',
  border: '1px solid var(--border-default)',
  padding: 8,
  borderRadius: 'var(--radius-sm)',
  gap: 8,
}

const DAMAGE_SPLITS_CHART_WIDTH = 730
const BAR_HEIGHT = 48
const CHART_PADDING = 80
const CHART_MARGIN_LEFT = 25
const Y_AXIS_WIDTH = 80
const PLOT_LEFT = CHART_MARGIN_LEFT + Y_AXIS_WIDTH
const CHART_RIGHT_MARGIN = 60
const PLOT_WIDTH = DAMAGE_SPLITS_CHART_WIDTH - PLOT_LEFT - CHART_RIGHT_MARGIN
const DAMAGE_TICK_LABEL_STYLE = { fontFamily: 'monospace', fontSize: '13px', fontWeight: 300 }

type FlattenedBar = {
  key: string,
  damageType: number,
  label: string,
  color: string,
  shape: (props: { x: number, y: number, width: number, height: number }) => ReactElement | null,
}

type LegendItem = {
  damageType: number,
  color: string,
  label: string,
}

type FlatRow = Record<string, number | string> & {
  name: string,
  total: number,
}

function flattenData(data: DamageSplitEntry[], t: TFunction<'optimizerTab'>): { rows: FlatRow[], bars: FlattenedBar[], legendItems: LegendItem[] } {
  const bars: FlattenedBar[] = []
  const rows: FlatRow[] = []
  const seenDamageTypes = new Set<number>()
  const legendItems: LegendItem[] = []

  for (let entryIdx = 0; entryIdx < data.length; entryIdx++) {
    const entry = data[entryIdx]
    const row: FlatRow = { name: entry.name, total: entry.total }

    for (let segIdx = 0; segIdx < entry.segments.length; segIdx++) {
      const seg = entry.segments[segIdx]
      const key = `${entryIdx}_${segIdx}`
      row[key] = seg.damage

      const isFirst = segIdx === 0
      const color = getDamageTypeColor(seg.damageType)
      bars.push({
        key,
        damageType: seg.damageType,
        label: seg.label,
        color,
        shape: GapBar(color, isFirst),
      })

      if (!seenDamageTypes.has(seg.damageType)) {
        seenDamageTypes.add(seg.damageType)
        legendItems.push({
          damageType: seg.damageType,
          color,
          label: decodeDamageTypeLabel(seg.damageType, t),
        })
      }
    }

    rows.push(row)
  }

  // Fill missing bar keys with 0 so recharts stacking accumulates positions correctly
  const allKeys = bars.map((b) => b.key)
  for (const row of rows) {
    for (const key of allKeys) {
      if (row[key] === undefined) {
        row[key] = 0
      }
    }
  }

  return { rows, bars, legendItems }
}

const SEGMENT_GAP = 2

function createBarLabelRenderer(maxTotal: number) {
  return function renderBarLabel(props: LabelProps) {
    const y = Number(props.y ?? 0)
    const height = Number(props.height ?? 0)
    const value = Number(props.value ?? 0)
    if (!value) return null
    // Calculate x position based on value and chart scale, not individual bar width
    const x = PLOT_LEFT + (value / maxTotal) * PLOT_WIDTH
    return (
      <text
        x={x + 8}
        y={y + height / 2}
        fill={chartColor}
        dominantBaseline='central'
        textRendering='geometricPrecision'
        fontWeight={300}
        fontSize={14}
      >
        {renderThousandsK(value)}
      </text>
    )
  }
}

function GapBar(color: string, isFirst: boolean) {
  return (props: { x: number, y: number, width: number, height: number }) => {
    if (props.width <= 0) return null
    if (isFirst) {
      return (
        <rect
          x={props.x}
          y={props.y}
          width={props.width}
          height={props.height}
          fill={color}
          stroke='none'
          shapeRendering='crispEdges'
        />
      )
    }
    return (
      <g>
        <rect
          x={props.x}
          y={props.y}
          width={SEGMENT_GAP}
          height={props.height}
          fill='rgba(128, 128, 128, 0.4)'
          stroke='none'
          shapeRendering='crispEdges'
        />
        <rect
          x={props.x + SEGMENT_GAP}
          y={props.y}
          width={Math.max(0, props.width - SEGMENT_GAP)}
          height={props.height}
          fill={color}
          stroke='none'
          shapeRendering='crispEdges'
        />
      </g>
    )
  }
}

function parseLabel(name: string): { num: string, label: string } {
  const match = name.match(/^(\d+)\.\s*(.+)$/)
  if (match) return { num: match[1], label: match[2] }
  return { num: '', label: name }
}

function dimNumberLeftTick(props: { x: string | number, y: string | number, payload: { value: string } }) {
  const { x, y, payload } = props
  const tx = Number(x) - 70
  const labelX = tx + 23
  const { num, label } = parseLabel(payload.value)

  return (
    <g role='img' aria-label={payload.value}>
      <title>{payload.value}</title>
      {num && <text x={tx} y={y} style={DAMAGE_TICK_LABEL_STYLE} dominantBaseline='central' fill='#667'>{num}.</text>}
      {/* The central baseline already centers each line. Zero cap height removes Recharts' extra offset. */}
      <Text
        x={labelX}
        y={y}
        width={PLOT_LEFT - labelX - 8}
        maxLines={2}
        lineHeight='14px'
        capHeight='0px'
        verticalAnchor='middle'
        dominantBaseline='central'
        fill={chartColor}
        style={DAMAGE_TICK_LABEL_STYLE}
      >
        {label}
      </Text>
    </g>
  )
}

function CustomTooltip({ active, payload, bars }: { active?: boolean, payload?: TooltipPayloadEntry[], bars: FlattenedBar[] }) {
  if (!active || !payload || payload.length === 0) return null

  const entries = payload.filter((p) => typeof p.value === 'number' && p.value > 0)
  if (entries.length === 0) return null

  return (
    <div className='pre-font' style={TOOLTIP_STYLE}>
      {entries.map((entry, idx) => {
        const barDef = bars.find((b) => b.key === entry.dataKey)
        if (!barDef) return null
        return (
          <Fragment key={entry.dataKey}>
            <span style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 14, fontWeight: 'bold' }}>{barDef.label}</div>
              <div>{localeNumberComma(Math.floor(entry.value as number))}</div>
            </span>
            {(idx !== entries.length - 1) && <Divider orientation='vertical' />}
          </Fragment>
        )
      })}
    </div>
  )
}

export function DamageSplitsChart({ data }: { data: DamageSplitEntry[] }) {
  const { t } = useTranslation('optimizerTab')
  const { rows, bars, legendItems } = useMemo(() => flattenData(data, t), [data, t])
  const chartHeight = Math.max(200, rows.length * BAR_HEIGHT + CHART_PADDING)
  const maxTotal = useMemo(() => Math.max(0, ...rows.map((r) => r.total)), [rows])
  const renderBarLabel = useMemo(() => createBarLabelRenderer(maxTotal), [maxTotal])

  if (rows.length === 0) {
    return null
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }} className='pre-font'>
      <BarChart
        layout='vertical'
        data={rows}
        margin={{ top: 15, right: CHART_RIGHT_MARGIN, bottom: 20, left: CHART_MARGIN_LEFT }}
        barCategoryGap='10%'
        width={DAMAGE_SPLITS_CHART_WIDTH}
        height={chartHeight}
      >
        <XAxis
          type='number'
          domain={[0, maxTotal]}
          tick={{ fill: chartColor, textRendering: 'geometricPrecision', fontWeight: 300, fontSize: 13 }}
          tickFormatter={(v: number) => renderThousandsK(v)}
          width={100}
        />
        <YAxis
          dataKey='name'
          type='category'
          axisLine={false}
          tickLine={false}
          tick={dimNumberLeftTick}
          tickMargin={15}
          width={Y_AXIS_WIDTH}
        />
        {/* Only animate opacity (not position) to prevent fly-in from corner on first render */}
        <Tooltip
          content={<CustomTooltip bars={bars} />}
          cursor={{ fill: 'rgba(255, 255, 255, 0.05)', stroke: 'none' }}
          isAnimationActive={false}
          wrapperStyle={RECHARTS_TOOLTIP_WRAPPER_STYLE}
        />

        {bars.map((bar, i) => (
          <Bar
            key={bar.key}
            dataKey={bar.key}
            stackId='a'
            fill={bar.color}
            shape={bar.shape}
            activeBar={false}
            isAnimationActive={false}
          >
            {/* Attach labels to last bar; position calculated from total value, not bar width */}
            {i === bars.length - 1 && <LabelList dataKey='total' position='right' content={renderBarLabel} />}
          </Bar>
        ))}
      </BarChart>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 16, marginTop: -10, paddingBlock: 8 }}>
        {legendItems.map((item) => (
          <div key={item.damageType} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: 2,
                backgroundColor: item.color,
              }}
            />
            <span style={{ fontSize: 13, color: chartColor }}>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
