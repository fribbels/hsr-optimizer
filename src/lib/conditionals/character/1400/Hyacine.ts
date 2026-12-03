import { Castorice } from 'lib/conditionals/character/1400/Castorice'
import { Cipher } from 'lib/conditionals/character/1400/Cipher'
import { Cyrene } from 'lib/conditionals/character/1400/Cyrene'
import { Evernight } from 'lib/conditionals/character/1400/Evernight'
import { Tribbie } from 'lib/conditionals/character/1400/Tribbie'
import {
  BuffPriority,
  SKILL_DMG_TYPE,
  ULT_DMG_TYPE,
} from 'lib/conditionals/conditionalConstants'
import {
  AbilityEidolon,
  type Conditionals,
  type ContentDefinition,
  createEnum,
} from 'lib/conditionals/conditionalUtils'
import { HitDefinitionBuilder } from 'lib/conditionals/hitDefinitionBuilder'
import { IfTimeWereAFlower } from 'lib/conditionals/lightcone/5star/IfTimeWereAFlower'
import { LiesAflutterInTheWind } from 'lib/conditionals/lightcone/5star/LiesAflutterInTheWind'
import { MakeFarewellsMoreBeautiful } from 'lib/conditionals/lightcone/5star/MakeFarewellsMoreBeautiful'
import { MayRainbowsRemainInTheSky } from 'lib/conditionals/lightcone/5star/MayRainbowsRemainInTheSky'
import { ThisLoveForever } from 'lib/conditionals/lightcone/5star/ThisLoveForever'
import { ToEvernightsStars } from 'lib/conditionals/lightcone/5star/ToEvernightsStars'
import {
  ConditionalActivation,
  ConditionalType,
  Parts,
  Sets,
  Stats,
} from 'lib/constants/constants'
import { newConditionalWgslWrapper } from 'lib/gpu/conditionals/dynamicConditionals'
import {
  containerActionVal,
  p_containerActionVal,
} from 'lib/gpu/injection/injectUtils'
import {
  wgslFalse,
  wgslTrue,
} from 'lib/gpu/injection/wgslUtils'
import { Source } from 'lib/optimization/buffSource'
import { StatKey } from 'lib/optimization/engine/config/keys'
import {
  DamageTag,
  ElementTag,
  SELF_ENTITY_INDEX,
  TargetTag,
} from 'lib/optimization/engine/config/tag'
import { type ComputedStatsContainer } from 'lib/optimization/engine/container/computedStatsContainer'
import {
  AbilityKind,
  DEFAULT_MEMO_SKILL,
  DEFAULT_SKILL_HEAL,
  DEFAULT_ULT_HEAL,
  END_MEMO_SKILL,
  NULL_TURN_ABILITY_NAME,
  START_SKILL,
  START_ULT,
  WHOLE_SKILL,
} from 'lib/optimization/rotation/turnAbilityConfig'
import { SortOption } from 'lib/optimization/sortOptions'
import { PresetEffects } from 'lib/scoring/presetEffects'
import {
  SPREAD_ORNAMENTS_2P_HEAL,
  SPREAD_RELICS_4P_HEAL,
} from 'lib/scoring/scoringConstants'
import { relics2pByStats } from 'lib/sets/setConfigRegistry'
import { wrappedFixedT } from 'lib/utils/i18nUtils'
import { type CharacterConfig } from 'types/characterConfig'
import {
  type ScoringMetadata,
  type SimulationMetadata,
} from 'types/metadata'

import {
  floorSafe,
  precisionRound,
} from 'lib/utils/mathUtils'
import { type Eidolon } from 'types/character'
import { type CharacterConditionalsController } from 'types/conditionals'
import {
  type OptimizerAction,
  type OptimizerContext,
} from 'types/optimizer'

export const HyacineEntities = createEnum('Hyacine', 'Ica')
export const HyacineAbilities: AbilityKind[] = [
  AbilityKind.BASIC,
  AbilityKind.SKILL_HEAL,
  AbilityKind.ULT_HEAL,
  AbilityKind.MEMO_SKILL,
  AbilityKind.BREAK,
]

const conditionals = (e: Eidolon, withContent: boolean): CharacterConditionalsController => {
  const t = wrappedFixedT(withContent).get(null, 'conditionals', 'Characters.Hyacine.Content')
  const tHeal = wrappedFixedT(withContent).get(null, 'conditionals', 'Common.HealAbility')
  const tBuff = wrappedFixedT(withContent).get(null, 'conditionals', 'Common.BuffPriority')
  const { basic, skill, ult, talent, memoSkill } = AbilityEidolon.ULT_BASIC_MEMO_SKILL_3_SKILL_TALENT_MEMO_TALENT_5
  const {
    SOURCE_BASIC,
    SOURCE_SKILL,
    SOURCE_ULT,
    SOURCE_TALENT,
    SOURCE_TRACE,
    SOURCE_MEMO,
    SOURCE_E1,
    SOURCE_E2,
    SOURCE_E4,
    SOURCE_E6,
  } = Source.character('1409')

  const basicScaling = basic(e, 0.50, 0.55)

  const skillHealScaling = skill(e, 0.08, 0.088)
  const skillHealFlat = skill(e, 160, 178)

  const ultHealScaling = ult(e, 0.10, 0.11)
  const ultHealFlat = ult(e, 200, 222.5)

  const ultHpBuffPercent = ult(e, 0.30, 0.33)
  const ultHpBuffFlat = ult(e, 600, 667.5)

  const talentHealingDmgStackValue = talent(e, 0.80, 0.88)

  const memoSkillScaling = memoSkill(e, 0.20, 0.22)

  // E1: extra heals, E6: tally increase
  const healTallyMultiplierDefault = (e >= 6)
    ? 50
    : (e >= 1)
    ? 30
    : 20

  const defaults = {
    healAbility: SKILL_DMG_TYPE,
    buffPriority: BuffPriority.MEMO,
    clearSkies: true,
    healTargetHp50: true,
    resBuff: true,
    spd200HpBuff: true,
    healingDmgStacks: 3,
    healTallyMultiplier: healTallyMultiplierDefault,
    e1HpBuff: true,
    e2SpdBuff: true,
    e4CdBuff: true,
    e6ResPen: true,
  }

  const teammateDefaults = {
    clearSkies: true,
    e1HpBuff: true,
    e2SpdBuff: true,
    e6ResPen: true,
  }

  const content: ContentDefinition<typeof defaults> = {
    buffPriority: {
      id: 'buffPriority',
      formItem: 'select',
      text: tBuff('Text'),
      content: tBuff('Content'),
      options: [
        { display: tBuff('Self'), value: BuffPriority.SELF, label: tBuff('Self') },
        { display: tBuff('Memo'), value: BuffPriority.MEMO, label: tBuff('Memo') },
      ],
      fullWidth: true,
    },
    healAbility: {
      id: 'healAbility',
      formItem: 'select',
      text: tHeal('Text'),
      content: tHeal('Content'),
      options: [
        { display: tHeal('Skill'), value: SKILL_DMG_TYPE, label: tHeal('Skill') },
        { display: tHeal('Ult'), value: ULT_DMG_TYPE, label: tHeal('Ult') },
      ],
      fullWidth: true,
    },
    healTargetHp50: {
      id: 'healTargetHp50',
      formItem: 'switch',
      text: t('healTargetHp50.text'),
      content: t('healTargetHp50.content'),
    },
    resBuff: {
      id: 'resBuff',
      formItem: 'switch',
      text: t('resBuff.text'),
      content: t('resBuff.content'),
    },
    spd200HpBuff: {
      id: 'spd200HpBuff',
      formItem: 'switch',
      text: t('spd200HpBuff.text'),
      content: t('spd200HpBuff.content'),
    },
    clearSkies: {
      id: 'clearSkies',
      formItem: 'switch',
      text: t('clearSkies.text'),
      content: t('clearSkies.content', {
        UltHpBuffScaling: precisionRound(100 * ultHpBuffPercent),
        UltHpBuffFlat: precisionRound(ultHpBuffFlat),
      }),
    },
    healingDmgStacks: {
      id: 'healingDmgStacks',
      formItem: 'slider',
      text: t('healingDmgStacks.text'),
      content: t('healingDmgStacks.content', {
        TalentDmgBuff: precisionRound(100 * talentHealingDmgStackValue),
      }),
      min: 0,
      max: 3,
    },
    healTallyMultiplier: {
      id: 'healTallyMultiplier',
      formItem: 'slider',
      text: t('healTallyMultiplier.text'),
      content: t('healTallyMultiplier.content'),
      min: 1,
      max: 100,
    },
    e1HpBuff: {
      id: 'e1HpBuff',
      formItem: 'switch',
      text: t('e1HpBuff.text'),
      content: t('e1HpBuff.content'),
      disabled: e < 1,
    },
    e2SpdBuff: {
      id: 'e2SpdBuff',
      formItem: 'switch',
      text: t('e2SpdBuff.text'),
      content: t('e2SpdBuff.content'),
      disabled: e < 2,
    },
    e4CdBuff: {
      id: 'e4CdBuff',
      formItem: 'switch',
      text: t('e4CdBuff.text'),
      content: t('e4CdBuff.content'),
      disabled: e < 4,
    },
    e6ResPen: {
      id: 'e6ResPen',
      formItem: 'switch',
      text: t('e6ResPen.text'),
      content: t('e6ResPen.content'),
      disabled: e < 6,
    },
  }

  const teammateContent: ContentDefinition<typeof teammateDefaults> = {
    clearSkies: content.clearSkies,
    e1HpBuff: content.e1HpBuff,
    e2SpdBuff: content.e2SpdBuff,
    e6ResPen: content.e6ResPen,
  }

  return {
    content: () => Object.values(content),
    teammateContent: () => Object.values(teammateContent),
    defaults: () => defaults,
    teammateDefaults: () => teammateDefaults,

    // Entity declarations
    entityDeclaration: () => Object.values(HyacineEntities),
    entityDefinition: (action: OptimizerAction, context: OptimizerContext) => {
      const r = action.characterConditionals as Conditionals<typeof content>
      return {
        [HyacineEntities.Hyacine]: {
          primary: true,
          summon: false,
          memosprite: false,
          memoBuffPriority: r.buffPriority !== BuffPriority.SELF,
        },
        [HyacineEntities.Ica]: {
          primary: false,
          summon: true,
          memosprite: true,
          memoBaseAtkScaling: 1.00,
          memoBaseDefScaling: 1.00,
          memoBaseHpScaling: 0.50,
          memoBaseHpFlat: 0,
          memoBaseSpdScaling: 0,
          memoBaseSpdFlat: 0,
        },
      }
    },

    // Action declarations
    actionDeclaration: () => [...HyacineAbilities],
    actionDefinition: (action: OptimizerAction, context: OptimizerContext) => {
      const r = action.characterConditionals as Conditionals<typeof content>

      // Select heal scaling based on user choice
      const healScaling = r.healAbility === SKILL_DMG_TYPE ? skillHealScaling : ultHealScaling
      const healFlat = r.healAbility === SKILL_DMG_TYPE ? skillHealFlat : ultHealFlat
      const healDamageType = r.healAbility === SKILL_DMG_TYPE ? DamageTag.SKILL : DamageTag.ULT

      return {
        [AbilityKind.BASIC]: {
          hits: [
            HitDefinitionBuilder.standardBasic()
              .damageElement(ElementTag.Wind)
              .hpScaling(basicScaling)
              .toughnessDmg(10)
              .build(),
          ],
        },
        [AbilityKind.SKILL_HEAL]: {
          hits: [
            HitDefinitionBuilder.skillHeal()
              .hpScaling(skillHealScaling)
              .flatHeal(skillHealFlat)
              .build(),
          ],
        },
        [AbilityKind.ULT_HEAL]: {
          hits: [
            HitDefinitionBuilder.ultHeal()
              .hpScaling(ultHealScaling)
              .flatHeal(ultHealFlat)
              .build(),
          ],
        },
        [AbilityKind.MEMO_SKILL]: {
          hits: [
            // Fake heal hit - computes heal value with all buffs, stores to register, but doesn't add to comboHeal
            HitDefinitionBuilder.heal()
              .damageType(healDamageType)
              .hpScaling(healScaling)
              .flatHeal(healFlat)
              .recorded(false)
              .build(),
            // Damage hit - reads from previous hit's register value
            HitDefinitionBuilder.healTally()
              .sourceEntity(HyacineEntities.Ica)
              .damageType(DamageTag.SKILL | DamageTag.MEMO)
              .damageElement(ElementTag.Wind)
              .healTallyScaling(memoSkillScaling * r.healTallyMultiplier)
              .referenceHitOffset(-1)
              .toughnessDmg(10)
              .build(),
          ],
        },
        [AbilityKind.BREAK]: {
          hits: [
            HitDefinitionBuilder.standardBreak(ElementTag.Wind).build(),
          ],
        },
      }
    },
    actionModifiers: () => [],

    // Container methods
    initializeConfigurationsContainer: (x: ComputedStatsContainer, action: OptimizerAction, context: OptimizerContext) => {
      const r = action.characterConditionals as Conditionals<typeof content>
    },

    precomputeEffectsContainer: (x: ComputedStatsContainer, action: OptimizerAction, context: OptimizerContext) => {
      const r = action.characterConditionals as Conditionals<typeof content>

      // Trace: 100% CR
      x.buff(StatKey.CR, 1.00, x.targets(TargetTag.SelfAndMemosprite).source(SOURCE_TRACE))

      // Trace: OHB when heal target HP < 50%
      x.buff(StatKey.OHB, (r.healTargetHp50) ? 0.25 : 0, x.targets(TargetTag.SelfAndMemosprite).source(SOURCE_TRACE))

      // Trace: RES buff
      x.buff(StatKey.RES, (r.resBuff) ? 0.50 : 0, x.source(SOURCE_TRACE))

      // Talent: Memosprite elemental DMG buff from healing stacks
      x.buff(StatKey.BOOST, r.healingDmgStacks * talentHealingDmgStackValue, x.target(HyacineEntities.Ica).source(SOURCE_TALENT))
    },

    precomputeMutualEffectsContainer: (x: ComputedStatsContainer, action: OptimizerAction, context: OptimizerContext) => {
      const m = action.characterConditionals as Conditionals<typeof teammateContent>

      // Ult: HP buff (Clear Skies)
      x.buff(StatKey.HP, (m.clearSkies) ? ultHpBuffFlat : 0, x.targets(TargetTag.FullTeam).source(SOURCE_ULT))
      x.buff(StatKey.HP_P, (m.clearSkies) ? ultHpBuffPercent : 0, x.targets(TargetTag.FullTeam).source(SOURCE_ULT))

      // E1: Additional HP% buff when Clear Skies active
      x.buff(StatKey.HP_P, (e >= 1 && m.e1HpBuff && m.clearSkies) ? 0.50 : 0, x.targets(TargetTag.FullTeam).source(SOURCE_E1))

      // E2: SPD% buff
      x.buff(StatKey.SPD_P, (e >= 2 && m.e2SpdBuff) ? 0.30 : 0, x.targets(TargetTag.FullTeam).source(SOURCE_E2))

      // E6: RES PEN buff
      x.buff(StatKey.RES_PEN, (e >= 6 && m.e6ResPen) ? 0.20 : 0, x.targets(TargetTag.FullTeam).source(SOURCE_E6))
    },

    finalizeCalculations: (x: ComputedStatsContainer, action: OptimizerAction, context: OptimizerContext) => {},
    newGpuFinalizeCalculations: (action: OptimizerAction, context: OptimizerContext) => '',

    dynamicConditionals: [
      {
        id: 'HyacineSpdActivation',
        type: ConditionalType.ABILITY,
        activation: ConditionalActivation.SINGLE,
        dependsOn: [Stats.SPD],
        chainsTo: [Stats.HP],
        condition: function(x: ComputedStatsContainer, action: OptimizerAction, context: OptimizerContext) {
          const r = action.characterConditionals as Conditionals<typeof content>

          return r.spd200HpBuff && x.getActionValueByIndex(StatKey.SPD, SELF_ENTITY_INDEX) >= 200
        },
        effect: (x: ComputedStatsContainer, action: OptimizerAction, context: OptimizerContext) => {
          const selfBaseHp = action.config.selfEntity.baseHp
          const memoEntityIndex = action.config.entityRegistry.getIndex(HyacineEntities.Ica)
          const memoBaseHp = action.config.entitiesArray[memoEntityIndex].baseHp

          x.buffDynamic(StatKey.HP, 0.20 * selfBaseHp, action, context, x.source(SOURCE_TRACE))
          x.buffDynamic(StatKey.HP, 0.20 * memoBaseHp, action, context, x.target(HyacineEntities.Ica).source(SOURCE_TRACE))
        },
        gpu: function(action: OptimizerAction, context: OptimizerContext) {
          const r = action.characterConditionals as Conditionals<typeof content>
          const config = action.config
          const memoEntityIndex = config.entityRegistry.getIndex(HyacineEntities.Ica)

          return newConditionalWgslWrapper(
            this,
            action,
            context,
            `
if (
  (*p_state).HyacineSpdActivation${action.actionIdentifier} == 0.0 &&
  ${containerActionVal(SELF_ENTITY_INDEX, StatKey.SPD, config)} >= 200.0 &&
  ${wgslTrue(r.spd200HpBuff)}
) {
  (*p_state).HyacineSpdActivation${action.actionIdentifier} = 1.0;
  ${p_containerActionVal(SELF_ENTITY_INDEX, StatKey.HP, config)} += 0.20 * ${config.selfEntity.baseHp};
  ${p_containerActionVal(memoEntityIndex, StatKey.HP, config)} += 0.20 * ${config.entitiesArray[memoEntityIndex].baseHp};
}
    `,
          )
        },
      },
      {
        id: 'HyacineSpdConversion',
        type: ConditionalType.ABILITY,
        activation: ConditionalActivation.CONTINUOUS,
        dependsOn: [Stats.SPD],
        chainsTo: [Stats.OHB, Stats.CD],
        condition: function(x: ComputedStatsContainer, action: OptimizerAction, context: OptimizerContext) {
          const r = action.characterConditionals as Conditionals<typeof content>

          return r.spd200HpBuff && x.getActionValueByIndex(StatKey.SPD, SELF_ENTITY_INDEX) > 200
        },
        effect: function(x: ComputedStatsContainer, action: OptimizerAction, context: OptimizerContext) {
          const r = action.characterConditionals as Conditionals<typeof content>
          if (!r.spd200HpBuff) {
            return
          }

          const statValue = x.getActionValueByIndex(StatKey.SPD, SELF_ENTITY_INDEX)
          const unconvertibleValue = x.getActionValueByIndex(StatKey.UNCONVERTIBLE_SPD_BUFF, SELF_ENTITY_INDEX)

          const stateValue = action.conditionalState[this.id] ?? 0
          const convertibleValue = Math.min(400, floorSafe(statValue - unconvertibleValue))

          if (convertibleValue <= 0) return

          const buffFull = Math.max(0, 0.01 * floorSafe(convertibleValue - 200))
          const buffDelta = buffFull - stateValue

          action.conditionalState[this.id] = buffFull

          x.buffDynamic(StatKey.UNCONVERTIBLE_OHB_BUFF, buffDelta, action, context, x.targets(TargetTag.SelfAndMemosprite).source(SOURCE_TRACE))
          x.buffDynamic(StatKey.OHB, buffDelta, action, context, x.targets(TargetTag.SelfAndMemosprite).source(SOURCE_TRACE))

          if (e >= 4 && r.e4CdBuff) {
            x.buffDynamic(StatKey.UNCONVERTIBLE_CD_BUFF, buffDelta * 2, action, context, x.targets(TargetTag.SelfAndMemosprite).source(SOURCE_E4))
            x.buffDynamic(StatKey.CD, buffDelta * 2, action, context, x.targets(TargetTag.SelfAndMemosprite).source(SOURCE_E4))
          }
        },
        gpu: function(action: OptimizerAction, context: OptimizerContext) {
          const r = action.characterConditionals as Conditionals<typeof content>
          const config = action.config
          const memoEntityIndex = config.entityRegistry.getIndex(HyacineEntities.Ica)

          return newConditionalWgslWrapper(
            this,
            action,
            context,
            `
if (${wgslFalse(r.spd200HpBuff)}) {
  return;
}

let stateValue: f32 = (*p_state).${this.id}${action.actionIdentifier};
let convertibleValue: f32 = min(400.0, floorSafe(${containerActionVal(SELF_ENTITY_INDEX, StatKey.SPD, config)} - ${
              containerActionVal(SELF_ENTITY_INDEX, StatKey.UNCONVERTIBLE_SPD_BUFF, config)
            }));

if (convertibleValue <= 0.0) {
  return;
}

let buffFull = max(0.0, 0.01 * floorSafe(convertibleValue - 200.0));
let buffDelta = buffFull - stateValue;

(*p_state).${this.id}${action.actionIdentifier} = buffFull;

${p_containerActionVal(SELF_ENTITY_INDEX, StatKey.UNCONVERTIBLE_OHB_BUFF, config)} += buffDelta;
${p_containerActionVal(memoEntityIndex, StatKey.UNCONVERTIBLE_OHB_BUFF, config)} += buffDelta;
${p_containerActionVal(SELF_ENTITY_INDEX, StatKey.OHB, config)} += buffDelta;
${p_containerActionVal(memoEntityIndex, StatKey.OHB, config)} += buffDelta;

if (${wgslTrue(e >= 4 && r.e4CdBuff)}) {
  ${p_containerActionVal(SELF_ENTITY_INDEX, StatKey.UNCONVERTIBLE_CD_BUFF, config)} += buffDelta * 2.0;
  ${p_containerActionVal(memoEntityIndex, StatKey.UNCONVERTIBLE_CD_BUFF, config)} += buffDelta * 2.0;
  ${p_containerActionVal(SELF_ENTITY_INDEX, StatKey.CD, config)} += buffDelta * 2.0;
  ${p_containerActionVal(memoEntityIndex, StatKey.CD, config)} += buffDelta * 2.0;
}
    `,
          )
        },
      },
    ],
  }
}

const simulation = (): SimulationMetadata => ({
  leaderboardEnabled: true,
  parts: {
    [Parts.Body]: [
      Stats.CD,
      Stats.HP_P,
      Stats.OHB,
    ],
    [Parts.Feet]: [
      Stats.SPD,
      Stats.HP_P,
    ],
    [Parts.PlanarSphere]: [
      Stats.HP_P,
      Stats.Wind_DMG,
    ],
    [Parts.LinkRope]: [
      Stats.HP_P,
    ],
  },
  substats: [
    Stats.CD,
    Stats.CR,
    Stats.HP_P,
    Stats.HP,
    Stats.SPD,
  ],
  errRopeEidolon: 0,
  comboTurnAbilities: [
    NULL_TURN_ABILITY_NAME,
    START_ULT,
    END_MEMO_SKILL,
    START_SKILL,
    END_MEMO_SKILL,
    START_SKILL,
    END_MEMO_SKILL,
  ],
  hardBreakpoints: [
    { stat: Stats.SPD, threshold: 200 },
  ],
  relicSets: [
    [Sets.WarriorGoddessOfSunAndThunder, Sets.WarriorGoddessOfSunAndThunder],
    [Sets.WorldRemakingDeliverer, Sets.WorldRemakingDeliverer],
    [Sets.HeroOfTriumphantSong, Sets.HeroOfTriumphantSong],
    [Sets.EagleOfTwilightLine, Sets.EagleOfTwilightLine],
    [Sets.MessengerTraversingHackerspace, Sets.MessengerTraversingHackerspace],
    relics2pByStats(Stats.CD, Stats.SPD_P, Stats.HP_P, Stats.OHB),
  ],
  ornamentSets: [
    Sets.GiantTreeOfRaptBrooding,
    Sets.BoneCollectionsSereneDemesne,
    Sets.ArcadiaOfWovenDreams,
    ...SPREAD_ORNAMENTS_2P_HEAL,
  ],
  deprioritizeBuffs: true,
  teammates: [
    {
      characterId: Castorice.id,
      lightCone: MakeFarewellsMoreBeautiful.id,
      characterEidolon: 0,
      lightConeSuperimposition: 1,
    },
    {
      characterId: Evernight.id,
      lightCone: ToEvernightsStars.id,
      characterEidolon: 0,
      lightConeSuperimposition: 1,
    },
    {
      characterId: Cyrene.id,
      lightCone: ThisLoveForever.id,
      characterEidolon: 0,
      lightConeSuperimposition: 1,
    },
  ],
  leaderboardTeams: [
    {
      deprioritizeBuffs: true,
      teammates: [
        { characterId: Castorice.id, lightCones: [MakeFarewellsMoreBeautiful.id] },
        { characterId: Evernight.id, lightCones: [ToEvernightsStars.id] },
        { characterId: Cyrene.id, lightCones: [ThisLoveForever.id] },
      ],
    },
  ],
})

const healSimulation = (): SimulationMetadata => ({
  leaderboardEnabled: true,
  parts: {
    [Parts.Body]: [Stats.OHB],
    [Parts.Feet]: [Stats.SPD, Stats.HP_P],
    [Parts.PlanarSphere]: [Stats.HP_P],
    [Parts.LinkRope]: [Stats.HP_P],
  },
  substats: [
    Stats.HP_P,
    Stats.HP,
    Stats.SPD,
    Stats.RES,
    Stats.CD,
  ],
  // Heals don't crit; the character weights value CD for the DPS board.
  prefilterWeights: {
    [Stats.HP]: 1,
    [Stats.HP_P]: 1,
    [Stats.SPD]: 1,
    [Stats.RES]: 0.50,
  },
  errRopeEidolon: 0,
  comboTurnAbilities: [
    NULL_TURN_ABILITY_NAME,
    DEFAULT_SKILL_HEAL,
    DEFAULT_ULT_HEAL,
    DEFAULT_SKILL_HEAL,
  ],
  relicSets: [
    [Sets.WarriorGoddessOfSunAndThunder, Sets.WarriorGoddessOfSunAndThunder],
    ...SPREAD_RELICS_4P_HEAL,
  ],
  ornamentSets: [
    Sets.GiantTreeOfRaptBrooding,
    ...SPREAD_ORNAMENTS_2P_HEAL,
  ],
  teammates: [
    {
      characterId: Castorice.id,
      lightCone: MakeFarewellsMoreBeautiful.id,
      characterEidolon: 0,
      lightConeSuperimposition: 1,
    },
    {
      characterId: Tribbie.id,
      lightCone: IfTimeWereAFlower.id,
      characterEidolon: 0,
      lightConeSuperimposition: 1,
    },
    {
      characterId: Cipher.id,
      lightCone: LiesAflutterInTheWind.id,
      characterEidolon: 0,
      lightConeSuperimposition: 1,
    },
  ],
  deprioritizeBuffs: true,
  leaderboardTeams: [
    {
      teammates: [
        { characterId: Castorice.id, lightCones: [MakeFarewellsMoreBeautiful.id] },
        { characterId: Evernight.id, lightCones: [ToEvernightsStars.id] },
        { characterId: Cyrene.id, lightCones: [ThisLoveForever.id] },
      ],
    },
  ],
})

const scoring = (): ScoringMetadata => ({
  stats: {
    [Stats.ATK]: 0,
    [Stats.ATK_P]: 0,
    [Stats.DEF]: 0,
    [Stats.DEF_P]: 0,
    [Stats.HP]: 1,
    [Stats.HP_P]: 1,
    [Stats.SPD]: 1,
    [Stats.CR]: 0,
    [Stats.CD]: 1,
    [Stats.EHR]: 0,
    [Stats.RES]: 0.50,
    [Stats.BE]: 0,
  },
  parts: {
    [Parts.Body]: [
      Stats.CD,
      Stats.HP_P,
      Stats.OHB,
    ],
    [Parts.Feet]: [
      Stats.SPD,
      Stats.HP_P,
    ],
    [Parts.PlanarSphere]: [
      Stats.HP_P,
      Stats.Wind_DMG,
    ],
    [Parts.LinkRope]: [
      Stats.HP_P,
      Stats.ERR,
    ],
  },
  presets: [
    PresetEffects.BANANA_SET,
    PresetEffects.WARRIOR_SET,
  ],
  defaultDamageType: DamageTag.MEMO,
  sortOption: SortOption.MEMO_SKILL,
  addedColumns: [SortOption.MEMO_SKILL, SortOption.SKILL_HEAL, SortOption.OHB],
  hiddenColumns: [SortOption.FUA, SortOption.DOT, SortOption.SKILL, SortOption.ULT],
  simulation: simulation(),
  healSimulation: healSimulation(),
  eidolonImage: 4,
})

const display = {
  imageCenter: {
    x: 1215,
    y: 1025,
    z: 1.05,
  },
  backgroundCenterOffset: {
    x: 30,
    y: 172,
    z: 0,
  },
  showcaseColor: '#bbf2d8',
}

export const Hyacine: CharacterConfig = {
  id: '1409',
  defaultLightCone: MayRainbowsRemainInTheSky.id,
  display,
  conditionals,
  get scoring() {
    return scoring()
  },
}
