import {
  CloseButton,
  Divider,
  NumberInput,
  Select,
} from '@mantine/core'
import type { UseFormReturnType } from '@mantine/form'
import type { TFunction } from 'i18next'
import { AeonAha } from 'lib/conditionals/character/1500/AeonAha'
import { Stats } from 'lib/constants/constants'
import { Assets } from 'lib/rendering/assets'
import { getGameMetadata } from 'lib/state/gameMetadata'
import type { AhaForm as AhaFormValues } from 'lib/stores/ahaTuningStore'
import { speedToContributionMultiplier } from 'lib/tabs/tabCalculators/ahaCalculations'
import localClasses from 'lib/tabs/tabCalculators/AhaPanelContent.module.css'
import sharedClasses from 'lib/tabs/tabCalculators/CalculatorPanel.module.css'
import {
  type ComboboxNumberGroup,
  ComboboxNumberInput,
} from 'lib/ui/ComboboxNumberInput'
import { HeaderText } from 'lib/ui/HeaderText'
import { PanelSection } from 'lib/ui/PanelSection'
import { localeNumber_000 } from 'lib/utils/i18nUtils'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

const classes = { ...sharedClasses, ...localClasses }

const TEAMMATE_KEYS = ['teammate0', 'teammate1', 'teammate2', 'teammate3'] as const
const RANK_COLORS = ['#dba96a', '#b96ccc', '#58b0dc', '#58cca0']
const BASE_COLOR = '#667181'

type AhaFormType = UseFormReturnType<AhaFormValues>
type TeammateKey = (typeof TEAMMATE_KEYS)[number]

interface TeammateRow {
  key: TeammateKey
  slot: number
  speed: number | ''
  rank: number | null
  contribution: number | null
  startOffset: number | null
  color: string
}

export interface AhaPanelContentProps {
  form: AhaFormType
  ahaSpeed: number
  ahaBase: number
  speeds: number[]
  teammateSpeed: number | null
  desiredValue: number | undefined
  spdOptions: ComboboxNumberGroup[]
  onDesiredChange: (value: number | undefined) => void
  t: TFunction<'calculatorsTab', 'AHA'>
}

const spdIconSection = <img src={Assets.getStatIcon(Stats.SPD)} alt='' style={{ height: 24 }} />

const sharedInputProps: NumberInput.Props = {
  allowNegative: false,
  hideControls: true,
  leftSection: spdIconSection,
  min: 0,
  stepHoldDelay: 300,
  stepHoldInterval: 50,
}

export function AhaPanelContent(props: AhaPanelContentProps) {
  const rows = buildTeammateRows(props.form.getValues())

  return (
    <div className={classes.panelCompact}>
      <PanelSection title={props.t(($) => $.Calculator.Title)}>
        <IntegratedRows form={props.form} rows={rows} ahaSpeed={props.ahaSpeed} ahaBase={props.ahaBase} t={props.t} />
        <FormulaSummary rows={rows} ahaSpeed={props.ahaSpeed} ahaBase={props.ahaBase} t={props.t} />
      </PanelSection>
      <Divider />
      <PanelSection title={props.t(($) => $.Solver.Title)}>
        <ReverseSolve {...props} />
      </PanelSection>
    </div>
  )
}

const ROW_HEIGHT = 36
const ROW_GAP = 3
const ROW_STEP = ROW_HEIGHT + ROW_GAP

function IntegratedRows({ form, rows, ahaSpeed, ahaBase, t }: {
  form: AhaFormType,
  rows: TeammateRow[],
  ahaSpeed: number,
  ahaBase: number,
  t: TFunction<'calculatorsTab', 'AHA'>,
}) {
  const visualPositions = getVisualPositions(rows)
  const filledCount = rows.filter((r) => r.rank != null).length

  return (
    <div className={classes.integratedRows}>
      <HeaderRow t={t} />
      <BaseIntegratedRow form={form} ahaSpeed={ahaSpeed} ahaBase={ahaBase} t={t} />
      {rows.map((row, domIndex) => {
        const visualPos = visualPositions[domIndex]
        const offset = (visualPos - domIndex) * ROW_STEP
        const isNextSlot = row.rank == null && visualPos === filledCount
        return (
          <IntegratedRow
            key={row.key}
            form={form}
            row={row}
            ahaSpeed={ahaSpeed}
            label={t(($) => $.Calculator.TeammateN, { position: '' })}
            style={{ transform: offset ? `translateY(${offset}px)` : undefined }}
            isNextSlot={isNextSlot}
          />
        )
      })}
    </div>
  )
}

function getVisualPositions(rows: TeammateRow[]): number[] {
  const filledCount = rows.filter((r) => r.rank != null).length
  let emptyIdx = 0
  return rows.map((row) => {
    if (row.rank != null) return row.rank
    return filledCount + emptyIdx++
  })
}

function HeaderRow({ t }: { t: TFunction<'calculatorsTab', 'AHA'> }) {
  return (
    <div className={`${classes.integratedRow} ${classes.headerRow}`}>
      <div className={classes.headerCell}>
        {t(($) => $.Calculator.Header.ElationTeammate)}
      </div>
      <div className={classes.headerCell}>
        {t(($) => $.Calculator.Header.CombatSpeed)}
      </div>
      <div className={classes.headerCell}>
        {t(($) => $.Calculator.Header.AhaSpeed)}
      </div>
    </div>
  )
}

function BaseIntegratedRow({ form, ahaSpeed, ahaBase, t }: {
  form: AhaFormType,
  ahaSpeed: number,
  ahaBase: number,
  t: TFunction<'calculatorsTab', 'AHA'>,
}) {
  const data = useMemo(() => {
    const AhaBaseSpd = getGameMetadata().characters[AeonAha.id].stats.SPD
    const AhaSigMeta = getGameMetadata().lightCones[AeonAha.defaultLightCone].superimpositions
    return [
      { value: 80, label: 'Disabled' },
      { value: AhaBaseSpd, label: 'Enabled: S0' },
      { value: AhaBaseSpd + AhaSigMeta[1][Stats.SPD], label: 'Enabled: S1' },
      { value: AhaBaseSpd + AhaSigMeta[2][Stats.SPD], label: 'Enabled: S2' },
      { value: AhaBaseSpd + AhaSigMeta[3][Stats.SPD], label: 'Enabled: S3' },
      { value: AhaBaseSpd + AhaSigMeta[4][Stats.SPD], label: 'Enabled: S4' },
      { value: AhaBaseSpd + AhaSigMeta[5][Stats.SPD], label: 'Enabled: S5' },
    ]
  }, [t])
  return (
    <div className={`${classes.integratedRow} ${classes.baseRow}`}>
      <div className={classes.rowSource}>{t(($) => $.Calculator.Constant)}</div>
      <Select
        form={form.key('ahaBase')}
        {...form.getInputProps('ahaBase')}
        defaultValue={data[0]}
        data={data}
        clearable={false}
        allowDeselect={false}
      />
      <div className={classes.rowTrack}>
        <div
          className={classes.rowSegment}
          style={{
            left: '0%',
            width: `${(ahaBase / ahaSpeed) * 100}%`,
            background: BASE_COLOR,
          }}
        />
      </div>
      <div className={classes.rowMeta}>+ {localeNumber_000(ahaBase)}</div>
    </div>
  )
}

function IntegratedRow({ form, row, ahaSpeed, label, style, isNextSlot }: {
  form: AhaFormType,
  row: TeammateRow,
  ahaSpeed: number,
  label: string,
  style?: React.CSSProperties,
  isNextSlot?: boolean,
}) {
  const hasContribution = row.contribution != null && row.startOffset != null
  const startOffset = row.startOffset ?? 0
  const contribution = row.contribution ?? 0
  const leftPct = hasContribution ? (startOffset / ahaSpeed) * 100 : 0
  const widthPct = hasContribution ? (contribution / ahaSpeed) * 100 : 0
  const contributionLabel = row.contribution == null ? '' : `+ ${localeNumber_000(row.contribution)}`

  return (
    <div className={`${classes.integratedRow} ${row.rank == null && !isNextSlot ? classes.emptyRow : ''}`} style={style}>
      <div className={classes.rowSource}>
        <span>{label}</span>
      </div>
      <NumberInput
        key={form.key(row.key)}
        {...form.getInputProps(row.key)}
        {...sharedInputProps}
        className={classes.rowInput}
        rightSection={row.speed !== '' && (
          <CloseButton
            size='xs'
            variant='transparent'
            tabIndex={-1}
            style={{ marginRight: 8 }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => form.setFieldValue(row.key, '')}
          />
        )}
        rightSectionPointerEvents='all'
      />
      <div className={classes.rowTrack}>
        {hasContribution && (
          <div
            className={classes.rowSegment}
            style={{
              left: `${leftPct}%`,
              width: `${widthPct}%`,
              background: row.color,
            }}
          />
        )}
      </div>
      <div className={classes.rowMeta}>
        <span>{contributionLabel}</span>
      </div>
    </div>
  )
}

const RANK_COUNT = 4

function FormulaSummary({ rows, ahaSpeed, ahaBase, t }: {
  rows: TeammateRow[],
  ahaSpeed: number,
  ahaBase: number,
  t: TFunction<'calculatorsTab', 'AHA'>,
}) {
  const byRank: (TeammateRow | null)[] = Array.from({ length: RANK_COUNT }, () => null)
  for (const row of rows) {
    if (row.rank != null) byRank[row.rank] = row
  }

  const { t: tStats } = useTranslation('common', { keyPrefix: 'ShortStats' })

  return (
    <math display='block' className={`${classes.formula} ${classes.wrappingEquation}`}>
      {/* The equation is a wrapping flex row. Each mrow is one term, so lines only break between terms. */}
      <mrow>
        <mtext>{t(($) => $.Calculator.Formula.Aha)}</mtext>
        <mo lspace='5px' rspace='5px'>=</mo>
        <mn>{ahaBase}</mn>
      </mrow>
      {byRank.map((row, rank) => <AhaFormulaTerm key={rank} row={row} rank={rank} t={t} />)}
      <mrow>
        <mo lspace='0' rspace='0.3em'>=</mo>
        <mn style={{ fontSize: 26, fontWeight: 750, color: 'rgba(255, 255, 255, 0.92)' }}>
          {localeNumber_000(ahaSpeed)}
        </mn>
        <mtext style={{ fontSize: 22, color: 'rgba(255, 255, 255, 0.5)', paddingLeft: 12 }}>
          {tStats(($) => $[Stats.SPD])}
        </mtext>
      </mrow>
    </math>
  )
}

function AhaFormulaTerm({ row, rank, t }: {
  row: TeammateRow | null,
  rank: number,
  t: TFunction<'calculatorsTab', 'AHA'>,
}) {
  const numerator = row != null && typeof row.speed === 'number'
    ? <mn style={{ color: row.color }}>{localeNumber_000(row.speed)}</mn>
    : (
      <msub style={{ color: '#8b8b8b' }}>
        <mi>{t(($) => $.Calculator.Formula.TeammateSymbol)}</mi>
        <mn>{rank + 1}</mn>
      </msub>
    )

  return (
    <mrow>
      <mo lspace='0' rspace='0.3em'>+</mo>
      <mo>(</mo>
      <mfrac>
        {numerator}
        <mn>{getDenominator(rank)}</mn>
      </mfrac>
      <mo>)</mo>
    </mrow>
  )
}

function ReverseSolve(props: AhaPanelContentProps) {
  const {
    ahaSpeed,
    speeds,
    teammateSpeed,
    desiredValue,
    spdOptions,
    onDesiredChange,
    t,
  } = props
  const allSlotsFilled = speeds.length >= 4
  const targetAlreadyMet = !allSlotsFilled && desiredValue !== undefined && ahaSpeed >= desiredValue
  const displaySpeed = teammateSpeed !== null && Math.abs(teammateSpeed) < 0.0005 ? 0 : teammateSpeed
  const outputValue = displaySpeed !== null ? localeNumber_000(displaySpeed) : ''

  return (
    <div className={classes.reverse}>
      <div className={classes.reverseInput}>
        <HeaderText>{t(($) => $.Solver.Input.DesiredAha)}</HeaderText>
        <ComboboxNumberInput
          value={desiredValue}
          onChange={onDesiredChange}
          options={spdOptions}
          min={0}
        />
      </div>
      <div className={classes.reverseOutput} style={{ opacity: !allSlotsFilled && teammateSpeed === null ? 0.3 : undefined }}>
        <HeaderText>
          {allSlotsFilled
            ? t(($) => $.Solver.Output.AllFilled)
            : (targetAlreadyMet
              ? t(($) => $.Solver.Output.AlreadyMet)
              : t(($) => $.Solver.Output[`Teammate${speeds.length as 0 | 1 | 2 | 3}`]))}
        </HeaderText>
        <span>{outputValue}</span>
      </div>
    </div>
  )
}

function buildTeammateRows(values: AhaFormValues): TeammateRow[] {
  const speedRows = TEAMMATE_KEYS
    .map((key, slot) => ({ key, slot, speed: values[key] }))
    .filter((row): row is { key: TeammateKey, slot: number, speed: number } => row.speed !== '')
    .sort((a, b) => {
      if (b.speed !== a.speed) return b.speed - a.speed
      return a.slot - b.slot
    })

  let cumulative = values.ahaBase
  const rankedRows = new Map<TeammateKey, Pick<TeammateRow, 'rank' | 'contribution' | 'startOffset' | 'color'>>()

  speedRows.forEach((row, rank) => {
    const contribution = row.speed * speedToContributionMultiplier(rank)
    rankedRows.set(row.key, {
      rank,
      contribution,
      startOffset: cumulative,
      color: RANK_COLORS[rank] ?? RANK_COLORS[3],
    })
    cumulative += contribution
  })

  return TEAMMATE_KEYS.map((key, slot) => {
    const ranked = rankedRows.get(key)
    return {
      key,
      slot,
      speed: values[key],
      rank: ranked?.rank ?? null,
      contribution: ranked?.contribution ?? null,
      startOffset: ranked?.startOffset ?? null,
      color: ranked?.color ?? BASE_COLOR,
    }
  })
}

function getDenominator(rank: number) {
  return Math.round(1 / speedToContributionMultiplier(rank))
}
