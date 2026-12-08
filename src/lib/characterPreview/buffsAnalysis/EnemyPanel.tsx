import { type TFunction } from 'i18next'
import {
  CardHeader,
  CardShell,
} from 'lib/characterPreview/buffsAnalysis/BuffGroup'
import styles from 'lib/characterPreview/buildAnalysis/BuffsAnalysisDisplay.module.css'
import { useTranslation } from 'react-i18next'
import type { OptimizerContext } from 'types/optimizer'

type EnemyRow = { label: string, value: string }

function formatEnemyRows(
  context: OptimizerContext,
  t: TFunction<'optimizerTab', 'ExpandedDataPanel.BuffsAnalysisDisplay.EnemyConfiguration'>,
  tCommon: TFunction<'common'>,
): EnemyRow[] {
  return [
    { label: t(($) => $.Level), value: `${context.enemyLevel}` },
    { label: t(($) => $.Res), value: `${(context.enemyDamageResistance * 100).toFixed(0)}%` },
    { label: t(($) => $.Efres), value: `${(context.enemyEffectResistance * 100).toFixed(0)}%` },
    { label: t(($) => $.Toughness), value: `${context.enemyMaxToughness}` },
    { label: t(($) => $.Targets), value: `${context.enemyCount}` },
    { label: t(($) => $.Weakness), value: context.enemyElementalWeak ? tCommon(($) => $.Yes) : tCommon(($) => $.No) },
    { label: t(($) => $.Broken), value: context.enemyWeaknessBroken ? tCommon(($) => $.Yes) : tCommon(($) => $.No) },
  ]
}

export function EnemyPanel({ avatarSrc, context }: {
  avatarSrc: string,
  context: OptimizerContext,
}) {
  const { t } = useTranslation('optimizerTab', { keyPrefix: 'ExpandedDataPanel.BuffsAnalysisDisplay.EnemyConfiguration' })
  const { t: tCommon } = useTranslation('common')
  const rows = formatEnemyRows(context, t, tCommon)

  return (
    <CardShell avatarSrc={avatarSrc}>
      <CardHeader label={t(($) => $.Header)} />
      {rows.map((row) => (
        <div key={row.label} className={styles.row}>
          <span className={styles.value}>
            {row.value}
          </span>
          <span className={styles.label}>{row.label}</span>
          <span className={styles.source}>
            {t(($) => $.Enemy)}
          </span>
        </div>
      ))}
    </CardShell>
  )
}
