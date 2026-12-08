import { ActionSelector } from 'lib/characterPreview/buffsAnalysis/ActionSelector'
import { BuffGroup } from 'lib/characterPreview/buffsAnalysis/BuffGroup'
import {
  FilterChangeContext,
  FilterContext,
  GROUP_ORDER,
} from 'lib/characterPreview/buffsAnalysis/designContext'
import { EnemyPanel } from 'lib/characterPreview/buffsAnalysis/EnemyPanel'
import {
  computeRelevantTags,
  FilterBar,
} from 'lib/characterPreview/buffsAnalysis/FilterBar'
import {
  collectAllBuffs,
  computeStatSums,
  HitDefinitionTable,
  StatSummaryTable,
} from 'lib/characterPreview/buffsAnalysis/StatSummary'
import styles from 'lib/characterPreview/buildAnalysis/BuffsAnalysisDisplay.module.css'
import { getCharacterConfig } from 'lib/conditionals/resolver/characterConfigRegistry'
import { BUFF_TYPE } from 'lib/optimization/buffSource'
import { generateContext } from 'lib/optimization/context/calculateContext'
import type { DamageTag } from 'lib/optimization/engine/config/tag'
import { Assets } from 'lib/rendering/assets'
import { originalScoringParams } from 'lib/scoring/simScoringUtils'
import { aggregatePerActionBuffs } from 'lib/simulations/combatBuffsAnalysis'
import type {
  BuffGroups,
  PerActionBuffGroups,
} from 'lib/simulations/combatBuffsAnalysis'
import { runStatSimulations } from 'lib/simulations/statSimulation'
import { type Simulation } from 'lib/simulations/statSimulationTypes'
import { DeferCreate } from 'lib/ui/DeferredRender'
import type { ReactElement } from 'react'
import {
  memo,
  useCallback,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { type Form } from 'types/form'
import type { OptimizerContext } from 'types/optimizer'

type BuffsAnalysisProps = {
  originalSim?: Simulation,
  simulationForm?: Form,
  perActionBuffGroups?: PerActionBuffGroups,
  context?: OptimizerContext,
  showcase?: boolean,
  compact?: boolean,
}

export const BuffsAnalysisDisplay = memo(function BuffsAnalysisDisplay({
  originalSim,
  simulationForm,
  perActionBuffGroups: perActionBuffGroupsProp,
  context: contextProp,
  showcase = false,
  compact = false,
}: BuffsAnalysisProps) {
  const { i18n } = useTranslation('charactersTab')
  const rerunResult = useMemo(
    () => perActionBuffGroupsProp ? null : rerunSim({ originalSim, simulationForm }),
    [perActionBuffGroupsProp, originalSim, simulationForm],
  )
  const perActionBuffGroups = perActionBuffGroupsProp ?? rerunResult?.perActionBuffGroups
  const context = contextProp ?? rerunResult?.context
  const characterId = simulationForm?.characterId ?? contextProp?.characterId
  const defaultDamageType = useMemo(
    () => characterId ? getCharacterConfig(characterId)?.scoring?.defaultDamageType as DamageTag | undefined : undefined,
    [characterId],
  )

  const [selectedAction, setSelectedAction] = useState<number | null>(null)
  const [selectedFilter, setSelectedFilter] = useState<DamageTag | null>(defaultDamageType ?? null)
  const toggleFilter = useCallback((tag: DamageTag | null) => {
    if (tag === null) {
      setSelectedFilter(null)
      return
    }
    setSelectedFilter((prev) => {
      const updated = (prev ?? 0) ^ tag
      return updated === 0 ? null : updated as DamageTag
    })
  }, [])

  const byAction = perActionBuffGroups?.byAction
  const rotationSteps = perActionBuffGroups?.rotationSteps
  const primaryAction = perActionBuffGroups?.primaryAction
  const buffGroups = useMemo(() => {
    if (!byAction || Object.keys(byAction).length === 0) return null
    if (selectedAction != null && rotationSteps?.[selectedAction]) {
      return rotationSteps[selectedAction].groups
    }
    return (primaryAction != null ? byAction[primaryAction] : undefined) ?? byAction[Object.keys(byAction)[0]]
  }, [byAction, selectedAction, rotationSteps, primaryAction])

  const allBuffs = useMemo(() => buffGroups ? collectAllBuffs(buffGroups) : [], [buffGroups])
  const relevantTags = useMemo(() => computeRelevantTags(allBuffs), [allBuffs])
  const statSums = useMemo(() => {
    return computeStatSums(allBuffs, selectedFilter)
    // computeStatSums returns translated labels, therefore implicit dependancy on selected language
  }, [allBuffs, selectedFilter, i18n.resolvedLanguage])

  if (!buffGroups) {
    return null
  }

  const primaryGroup = buffGroups[BUFF_TYPE.PRIMARY]
  const firstPrimaryId = primaryGroup ? Object.keys(primaryGroup)[0] : undefined
  const summaryAvatarSrc = firstPrimaryId ? Assets.getCharacterAvatarById(firstPrimaryId) : Assets.getBlank()

  const statSummary = (
    <DeferCreate>
      <StatSummaryTable sums={statSums} avatarSrc={summaryAvatarSrc} />
    </DeferCreate>
  )

  const hitAndEnemy = (
    <>
      {context && (
        <>
          <DeferCreate>
            <HitDefinitionTable
              avatarSrc={summaryAvatarSrc}
              context={context}
              selectedAction={selectedAction}
            />
          </DeferCreate>
          <DeferCreate>
            <EnemyPanel
              avatarSrc={summaryAvatarSrc}
              context={context}
            />
          </DeferCreate>
        </>
      )}
    </>
  )

  const buffsColumn = <GroupedLayout buffGroups={buffGroups} />

  const actionSelector = rotationSteps && (
    <ActionSelector
      compact={compact}
      rotationSteps={rotationSteps}
      selectedAction={selectedAction}
      onActionChange={setSelectedAction}
      id={context?.characterId}
    />
  )

  const filterBar = <FilterBar selectedFilter={selectedFilter} onFilterChange={toggleFilter} relevantTags={relevantTags} />

  return (
    <FilterContext.Provider value={selectedFilter}>
      <FilterChangeContext.Provider value={toggleFilter}>
        {showcase
          ? (
            <div className={styles.showcase} data-compact={compact || undefined}>
              {actionSelector}
              {filterBar}
              <div className={styles.panels}>
                <div className={styles.stack}>
                  {statSummary}
                  {hitAndEnemy}
                </div>
                {buffsColumn}
              </div>
            </div>
          )
          : (
            <div className={styles.optimizer}>
              {statSummary}
              {filterBar}
              {actionSelector}
              {buffsColumn}
              {filterBar}
              {hitAndEnemy}
            </div>
          )}
      </FilterChangeContext.Provider>
    </FilterContext.Provider>
  )
})

function GroupedLayout({ buffGroups }: { buffGroups: BuffGroups }) {
  const groups: ReactElement[] = []

  for (const buffType of GROUP_ORDER) {
    const groupMap = buffGroups[buffType]
    if (!groupMap) continue

    for (const [id, buffs] of Object.entries(groupMap)) {
      if (buffs.length === 0) continue

      groups.push(
        <DeferCreate key={`${buffType}-${id}`}>
          <BuffGroup id={id} buffs={buffs} buffType={buffType} />
        </DeferCreate>,
      )
    }
  }
  return <div className={styles.stack}>{groups}</div>
}

type RerunResult = {
  perActionBuffGroups: PerActionBuffGroups,
  context: OptimizerContext,
}

function rerunSim({ simulationForm, originalSim }: {
  simulationForm: Form | undefined,
  originalSim: Simulation | undefined,
}): RerunResult | null {
  if (!simulationForm || !originalSim) return null

  const form = {
    ...simulationForm,
    trace: true,
  }
  const context = generateContext(form)
  const rerun = runStatSimulations([originalSim], form, context, originalScoringParams)[0]
  if (!rerun.actionBuffSnapshots) return null

  const perActionBuffGroups = aggregatePerActionBuffs(rerun.actionBuffSnapshots, rerun.rotationBuffSteps ?? [], rerun.x, form, context.primaryAbilityKey)
  return { perActionBuffGroups, context }
}
