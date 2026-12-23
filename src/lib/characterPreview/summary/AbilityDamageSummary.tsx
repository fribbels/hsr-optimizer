import { usePromise } from 'hooks/usePromise'
import { ScoringColumnKind } from 'lib/characterPreview/buildAnalysis/ScoringColumns'
import classes from 'lib/characterPreview/summary/AbilityDamageSummary.module.css'
import summaryStyles from 'lib/characterPreview/summary/summaryStyles.module.css'
import {
  AbilityKind,
  toTurnAbility,
} from 'lib/optimization/rotation/turnAbilityConfig'
import { SCORING_CONFIG_REGISTRY } from 'lib/scoring/scoringConfig'
import { formatSimScore } from 'lib/scoring/simScoringUtils'
import type { SimulationScore } from 'lib/scoring/simScoringUtils'
import type { RotationDamageStep } from 'lib/simulations/statSimulationTypes'
import {
  getUniqueAbilityName,
  toI18NVisual,
} from 'lib/utils/displayUtils'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import type { CharacterId } from 'types/character'
import type { ScoringConfigType } from 'types/metadata'

interface SynchronousAbilityDamageSummaryProps {
  rotationDamage: RotationDamageStep[]
  configType: ScoringConfigType
  id: CharacterId
}
interface AsynchronousAbilityDamageSummaryProps {
  promise: Promise<SimulationScore | null>
  mode: ScoringColumnKind.BENCHMARK | ScoringColumnKind.PERFECT
  configType: ScoringConfigType
  header?: React.ReactNode
  wrapperClassName?: string
  id: CharacterId
}

export function SummaryRows({ entries }: { entries: [string, string][] }) {
  return (
    <div className={summaryStyles.zebraContainer}>
      {entries.map(([label, value], idx) => (
        <div key={idx} className={classes.row}>
          <span className={summaryStyles.label}>{label}</span>
          <span className={summaryStyles.label}>{value}</span>
        </div>
      ))}
    </div>
  )
}

export const AbilityDamageSummary = memo(function AbilityDamageSummary({
  rotationDamage,
  configType,
  id,
}: SynchronousAbilityDamageSummaryProps) {
  const { t } = useTranslation('optimizerTab')
  const { t: tCommon } = useTranslation('common')
  const thousands = SCORING_CONFIG_REGISTRY[configType].thousands

  const displayableSteps = rotationDamage.filter((step) => step.actionType !== AbilityKind.NULL)
  if (displayableSteps.length === 0) return null

  const uniqueAbilityName = getUniqueAbilityName(tCommon, id)
  const entries: [string, string][] = displayableSteps.map((step, idx) => [
    `${idx + 1}. ${toI18NVisual(toTurnAbility(step.actionName), t, uniqueAbilityName)}`,
    step.damage ? formatSimScore(step.damage, step.buffStat, 1, thousands) : '',
  ])

  return <SummaryRows entries={entries} />
})

export const AsyncAbilityDamageSummary = memo(
  function AsyncAbilityDamageSummary({ promise, mode, configType, header, wrapperClassName, id }: AsynchronousAbilityDamageSummaryProps) {
    const output = usePromise(promise)
    const rotationDamage = output?.[mode === ScoringColumnKind.BENCHMARK ? 'benchmarkSim' : 'maximumSim']?.result?.rotationDamage
    if (!rotationDamage?.some((step) => step.actionType !== AbilityKind.NULL)) return null

    if (header) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className={wrapperClassName}>
          {header}
          <AbilityDamageSummary rotationDamage={rotationDamage} configType={configType} id={id} />
        </div>
      )
    }

    return <AbilityDamageSummary rotationDamage={rotationDamage} configType={configType} id={id} />
  },
)
