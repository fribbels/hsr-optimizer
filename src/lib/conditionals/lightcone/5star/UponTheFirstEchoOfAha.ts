import {
  type Conditionals,
  type ContentDefinition,
} from 'lib/conditionals/conditionalUtils'
import { Source } from 'lib/optimization/buffSource'
import { StatKey } from 'lib/optimization/engine/config/keys'
import { TargetTag } from 'lib/optimization/engine/config/tag'
import { type ComputedStatsContainer } from 'lib/optimization/engine/container/computedStatsContainer'
import { wrappedFixedT } from 'lib/utils/i18nUtils'
import { precisionRound } from 'lib/utils/mathUtils'
import { type LightConeConditionalsController } from 'types/conditionals'
import { type SuperImpositionLevel } from 'types/lightCone'
import { type LightConeConfig } from 'types/lightConeConfig'
import {
  type OptimizerAction,
  type OptimizerContext,
} from 'types/optimizer'

const conditionals = (s: SuperImpositionLevel, withContent: boolean): LightConeConditionalsController => {
  const { SOURCE_LC } = Source.lightCone(UponTheFirstEchoOfAha.id)

  const t = wrappedFixedT(withContent).get(null, 'conditionals', 'Lightcones.UponTheFirstEchoOfAha.Content')

  const sValuesDefPen = [0.16, 0.18, 0.20, 0.22, 0.24]

  const defaults = {
    teamDefPen: true,
  }

  const teammateDefaults = {
    teamDefPen: true,
  }

  const content: ContentDefinition<typeof defaults> = {
    teamDefPen: {
      lc: true,
      id: 'teamDefPen',
      formItem: 'switch',
      text: t(($) => $.teamDefPen.text),
      content: t(($) => $.teamDefPen.content, {DefPen: precisionRound(100 * sValuesDefPen[s])}),
    },
  }

  const teammateContent: ContentDefinition<typeof teammateDefaults> = {
    teamDefPen: content.teamDefPen,
  }

  return {
    content: () => Object.values(content),
    teammateContent: () => Object.values(teammateContent),
    defaults: () => defaults,
    teammateDefaults: () => teammateDefaults,
    precomputeMutualEffectsContainer: (x: ComputedStatsContainer, action: OptimizerAction, context: OptimizerContext) => {
      const m = action.lightConeConditionals as Conditionals<typeof teammateContent>

      x.buff(StatKey.DEF_PEN, m.teamDefPen ? sValuesDefPen[s] : 0, x.targets(TargetTag.FullTeam).source(SOURCE_LC))
    },
  }
}

export const UponTheFirstEchoOfAha: LightConeConfig = {
  id: '23065',
  conditionals,
}
