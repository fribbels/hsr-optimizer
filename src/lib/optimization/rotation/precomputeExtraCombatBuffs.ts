import { unconvertibleKeyToAKey } from 'lib/conditionals/evaluation/statConversionConfig'
import { HitDefinitionBuilder } from 'lib/conditionals/hitDefinitionBuilder'
import { Stats } from 'lib/constants/constants'
import { Source } from 'lib/optimization/buffSource'
import {
  AKey,
  getAKeyConfig,
} from 'lib/optimization/engine/config/keys'
import { Operator } from 'lib/optimization/engine/config/statsConfig'
import {
  DamageTag,
  ElementTag,
  OutputTag,
} from 'lib/optimization/engine/config/tag'
import type { ComputedStatsContainer } from 'lib/optimization/engine/container/computedStatsContainer'
import { DamageFunctionType } from 'lib/optimization/engine/damage/damageCalculator'
import type { AbilityKind } from 'lib/optimization/rotation/turnAbilityConfig'
import { arrayIncludes } from 'lib/utils/arrayUtils'
import {
  type CombatActionModifier,
  type CombatBuff,
  type CombatBuffItem,
  CombatBuffType,
  type CombatStatBuff,
  type Form,
} from 'types/form'
import type {
  AdditionalHit,
  BreakHit,
  CritHit,
  DotHit,
  ElationHit,
  SuperBreakHit,
} from 'types/hitConditionalTypes'
import type { OptimizerAction } from 'types/optimizer'

function forEachEnabledBuff(items: CombatBuffItem[], apply: (buff: CombatBuff) => void) {
  for (const item of items) {
    if (item.disabled) continue

    if (item.type !== CombatBuffType.Group) {
      apply(item)
      continue
    }

    for (const buff of item.buffs) {
      if (!buff.disabled) apply(buff)
    }
  }
}

export function precomputeExtraCombatBuffs(x: ComputedStatsContainer, request: Form): void {
  forEachEnabledBuff(request.combatBuffs, (buff) => {
    if (buff.type === CombatBuffType.StatBuff) applyStatBuff(x, buff)
  })
}

function applyStatBuff(x: ComputedStatsContainer, buff: CombatStatBuff) {
  const { value: displayValue, targetTag, damageTags, elementTags } = buff

  const statKey = AKey[buff.statKey]
  const keyConfig = getAKeyConfig(buff.statKey)

  // The editor stores percentages in display units.
  const value = keyConfig.flat ? displayValue : displayValue / 100
  const config = x.targets(targetTag)

  if (keyConfig.hit && (damageTags.length || elementTags.length)) {
    // Filtered buffs target damage hits by default. Healing uses a separate output tag.
    if (statKey === AKey.OHB) config.outputType(OutputTag.HEAL)

    if (damageTags.length) {
      config.damageType(damageTags.reduce((mask, tag) => mask | tag, DamageTag.None))
    }

    if (elementTags.length) {
      config.elements(elementTags.reduce((mask, tag) => mask | tag, ElementTag.None))
    }
  }

  const target = config.source(Source.EXTRA_COMBAT_BUFFS)
  x.internalBuff(statKey, value, keyConfig.buffOperator ?? Operator.ADD, target)

  // An unconvertible bonus grants the stat and excludes the same amount from conversions.
  const baseKey = unconvertibleKeyToAKey[statKey]
  if (baseKey != null) x.buff(baseKey, value, target)
}

export function applyExtraHits(action: OptimizerAction, items: CombatBuffItem[]) {
  forEachEnabledBuff(items, (buff) => {
    if (buff.type === CombatBuffType.ActionModifier) applyExtraHit(action, buff)
  })
}

function applyExtraHit(action: OptimizerAction, buff: CombatActionModifier) {
  if (!action.hits) return

  // An empty selection applies to every ability, including heals and shields.
  if (buff.abilities.length && !arrayIncludes<AbilityKind>(buff.abilities, action.actionType)) return

  const kind = buff.kind
  switch (kind) {
    case DamageFunctionType.Dot: {
      action.hits.push(
        HitDefinitionBuilder.standardDot()
          .damageElement(buff.element)
          .atkScaling(buff.atkScaling / 100)
          .dotBaseChance(buff.dotBaseChance / 100)
          .build() as DotHit,
      )
      break
    }

    case DamageFunctionType.Additional: {
      action.hits.push(
        HitDefinitionBuilder.standardAdditional()
          .damageElement(buff.element)
          .atkScaling(buff.atkScaling / 100)
          .crOverride(buff.critRate / 100)
          .cdOverride(buff.critDamage / 100)
          .build() as AdditionalHit,
      )
      break
    }

    case DamageFunctionType.SuperBreak: {
      // Each toughness hit produces its own Super Break hit.
      // Snapshot the sources before appending to the same array.
      const sources = action.hits.filter((hit) => hit.toughnessDmg || hit.fixedToughnessDmg)

      for (const source of sources) {
        action.hits.push(
          HitDefinitionBuilder.standardSuperBreak(buff.element)
            .referenceHit(source)
            .sourceEntity(source.sourceEntity)
            .superBreakScalingOverride(buff.superBreakScaling / 100)
            .build() as SuperBreakHit,
        )
      }
      break
    }

    case DamageFunctionType.Crit: {
      let builder = HitDefinitionBuilder.crit()
        .damageType(buff.critDamageType.reduce((mask, tag) => mask | tag, DamageTag.None))
        .damageElement(buff.element)
        .directHit(false)

      switch (buff.critScalingStat) {
        case Stats.ATK:
          builder = builder.atkScaling(buff.critScalingValue / 100)
          break
        case Stats.DEF:
          builder = builder.defScaling(buff.critScalingValue / 100)
          break
        case Stats.HP:
          builder = builder.hpScaling(buff.critScalingValue / 100)
          break
        default:
          throw new Error(`Unsupported CRIT scaling stat: ${buff.critScalingStat satisfies never}`)
      }

      action.hits.push(builder.build() as CritHit)
      break
    }

    case DamageFunctionType.Break: {
      const hit = HitDefinitionBuilder.standardBreak(buff.element)
        .specialScaling(buff.breakScaling / 100)
        .build()

      action.hits.push(hit as BreakHit)
      break
    }

    case DamageFunctionType.Elation: {
      const hit = HitDefinitionBuilder.elation()
        .damageType(DamageTag.ELATION)
        .damageElement(buff.element)
        .directHit(false)
        .elationScaling(buff.elationScaling / 100)
        .punchlineStacks(buff.punchlineStacks)
        .build()

      action.hits.push(hit as ElationHit)
      break
    }

    default:
      throw new Error(`Unsupported extra hit formula: ${kind satisfies never}`)
  }
}
