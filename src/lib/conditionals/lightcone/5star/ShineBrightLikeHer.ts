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
  const { SOURCE_LC } = Source.lightCone(ShineBrightLikeHer.id)
  const t = wrappedFixedT(withContent).get(null, 'conditionals', 'Lightcones.ShineBrightLikeHer.Content')
  const sValuesCd = [0.40, 0.50, 0.60, 0.70, 0.80]

  const defaults = { ourMelody: true }
  const teammateDefaults = { ourMelody: true }
  const content: ContentDefinition<typeof defaults> = {
    ourMelody: {
      lc: true,
      id: 'ourMelody',
      formItem: 'switch',
      text: t(($) => $.ourMelody.text),
      content: t(($) => $.ourMelody.content, {CDBuff: precisionRound(100 * sValuesCd[s])}),
    },
  }
  const teammateContent: ContentDefinition<typeof teammateDefaults> = { ourMelody: content.ourMelody }

  return {
    content: () => Object.values(content),
    defaults: () => defaults,
    teammateContent: () => Object.values(teammateContent),
    teammateDefaults: () => teammateDefaults,
    precomputeMutualEffectsContainer: (x: ComputedStatsContainer, action: OptimizerAction, context: OptimizerContext) => {
      const m = action.lightConeConditionals as Conditionals<typeof teammateContent>
      x.buff(StatKey.CD, (m.ourMelody) ? sValuesCd[s] : 0, x.targets(TargetTag.FullTeam).source(SOURCE_LC))
    },
  }
}

export const ShineBrightLikeHer: LightConeConfig = {
  id: '23067',
  conditionals,
}
