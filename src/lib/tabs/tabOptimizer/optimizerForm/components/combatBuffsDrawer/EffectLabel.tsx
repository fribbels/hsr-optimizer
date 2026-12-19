import { IconPlus } from '@tabler/icons-react'
import {
  PathNames,
  Stats,
} from 'lib/constants/constants'
import { ElementTag } from 'lib/optimization/engine/config/tag'
import { ContainerKeyToExternal } from 'lib/optimization/engine/container/computedStatsContainer'
import { DamageFunctionType as Kind } from 'lib/optimization/engine/damage/damageCalculator'
import type { CombatStatKey } from 'lib/optimization/rotation/combatStatKey'
import { Assets } from 'lib/rendering/assets'
import css from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/EffectRows.module.css'
import {
  amountField,
  buffDetail,
  buffTitle,
  elementName,
  formulaName,
  t,
  tCommon,
  tHit,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import {
  type CombatActionModifier,
  type CombatBuff,
  CombatBuffType,
} from 'types/form'

export function HitIcon({ element, size = 22 }: { element: ElementTag, size?: number }) {
  const hit = t(($) => $.ExtraHit)
  if (element === ElementTag.None) return <IconPlus size={size} role='img' title={hit} />
  const label = `${elementName(element)} · ${hit}`
  return <img src={Assets.getElement(ElementTag[element])} alt={label} title={label} width={size} height={size} />
}

export function statIcon(stat: CombatStatKey) {
  const key = ContainerKeyToExternal[stat]
  return key ? <img src={Assets.getStatIcon(key, true)} alt='' width={22} height={22} /> : null
}

function HitScaling({ buff }: { buff: CombatActionModifier }) {
  if (buff.kind === Kind.Elation) {
    const label = tHit(($) => $.Elation.Punchline)
    return (
      <span className={css.stacks} title={label}>
        <img src={Assets.getPath(PathNames.Elation)} alt={label} width={16} height={16} /> × {buff.punchlineStacks}
      </span>
    )
  }
  if (buff.kind === Kind.Crit) return <span>{tCommon(($) => $.Stats[buff.critScalingStat])}</span>
  if (buff.kind === Kind.Dot || buff.kind === Kind.Additional) return <span>{tCommon(($) => $.Stats[Stats.ATK])}</span>
  return null
}

export function EffectAmount({ buff }: { buff: CombatBuff }) {
  const { value, unit } = amountField(buff)
  return (
    <span className={css.amount}>
      {buff.type === CombatBuffType.StatBuff && value > 0 && '+'}
      {value}
      {unit} {buff.type === CombatBuffType.ActionModifier && <HitScaling buff={buff} />}
    </span>
  )
}

export function EffectLabel({ buff, showAmount = false }: { buff: CombatBuff, showAmount?: boolean }) {
  const stat = buff.type === CombatBuffType.StatBuff
  return (
    <span className={css.effect}>
      {stat ? statIcon(buff.statKey) : <HitIcon element={buff.element} />}
      <span>
        <span className={css.effectName}>
          {stat ? buffTitle(buff) : formulaName(buff.kind)}
          {showAmount ? <EffectAmount buff={buff} /> : !stat && <HitScaling buff={buff} />}
        </span>
        <span className={css.detail}>{buffDetail(buff)}</span>
      </span>
    </span>
  )
}
