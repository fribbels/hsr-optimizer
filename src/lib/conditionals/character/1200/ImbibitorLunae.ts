import i18next from 'i18next'
import {
  aoe,
  ashblazingMulti,
  blast,
} from 'lib/conditionals/ashblazingCompute'
import { SparkleB1 } from 'lib/conditionals/character/1300/SparkleB1'
import { Cipher } from 'lib/conditionals/character/1400/Cipher'
import { PermansorTerrae } from 'lib/conditionals/character/1400/PermansorTerrae'
import { RobinSummeretto } from 'lib/conditionals/character/1500/RobinSummeretto'
import {
  boostAshblazingAtkContainer,
  gpuBoostAshblazingAtkContainer,
} from 'lib/conditionals/conditionalFinalizers'
import {
  AbilityEidolon,
  type Conditionals,
  type ContentDefinition,
  createEnum,
} from 'lib/conditionals/conditionalUtils'
import { hasExEidolon } from 'lib/conditionals/exEidolons'
import { HitDefinitionBuilder } from 'lib/conditionals/hitDefinitionBuilder'
import { DanceDanceDance } from 'lib/conditionals/lightcone/4star/DanceDanceDance'
import { AGroundedAscent } from 'lib/conditionals/lightcone/5star/AGroundedAscent'
import { BrighterThanTheSun } from 'lib/conditionals/lightcone/5star/BrighterThanTheSun'
import { EarthlyEscapade } from 'lib/conditionals/lightcone/5star/EarthlyEscapade'
import { LiesAflutterInTheWind } from 'lib/conditionals/lightcone/5star/LiesAflutterInTheWind'
import { ThoughWorldsApart } from 'lib/conditionals/lightcone/5star/ThoughWorldsApart'
import {
  CURRENT_DATA_VERSION,
  Parts,
  Sets,
  Stats,
} from 'lib/constants/constants'
import { Source } from 'lib/optimization/buffSource'
import { StatKey } from 'lib/optimization/engine/config/keys'
import {
  DamageTag,
  ElementTag,
} from 'lib/optimization/engine/config/tag'
import { type ComputedStatsContainer } from 'lib/optimization/engine/container/computedStatsContainer'
import {
  AbilityKind,
  DEFAULT_FUA,
  END_BASIC,
  NULL_TURN_ABILITY_NAME,
  START_ULT,
  WHOLE_BASIC,
} from 'lib/optimization/rotation/turnAbilityConfig'
import { SortOption } from 'lib/optimization/sortOptions'
import { PresetEffects } from 'lib/scoring/presetEffects'
import {
  SPREAD_ORNAMENTS_2P_GENERAL_CONDITIONALS,
  SPREAD_RELICS_4P_GENERAL_CONDITIONALS,
} from 'lib/scoring/scoringConstants'
import { wrappedFixedT } from 'lib/utils/i18nUtils'

import {
  type Eidolon,
  ExEidolon,
  type ExFlags,
} from 'types/character'
import { type CharacterConfig } from 'types/characterConfig'
import {
  type ScoringMetadata,
  type SimulationMetadata,
} from 'types/metadata'

import { precisionRound } from 'lib/utils/mathUtils'
import { type CharacterConditionalsController } from 'types/conditionals'
import {
  type OptimizerAction,
  type OptimizerContext,
} from 'types/optimizer'

export const ImbibitorLunaeEntities = createEnum('ImbibitorLunae')
export const ImbibitorLunaeAbilities: AbilityKind[] = [
  AbilityKind.BASIC,
  AbilityKind.ULT,
  AbilityKind.BREAK,
]

const conditionals = (e: Eidolon, withContent: boolean, ex: ExFlags): CharacterConditionalsController => {
  const ex1 = hasExEidolon(ex, ExEidolon.EX1)
  const betaContent = i18next.t(($) => $.BetaMessage, { ns: 'conditionals', Version: CURRENT_DATA_VERSION })
  const t = wrappedFixedT(withContent).get(null, 'conditionals', 'Characters.ImbibitorLunae')
  const { basic, skill, ult, talent } = AbilityEidolon.SKILL_BASIC_3_ULT_TALENT_5
  const {
    SOURCE_BASIC,
    SOURCE_SKILL,
    SOURCE_ULT,
    SOURCE_TALENT,
    SOURCE_TECHNIQUE,
    SOURCE_TRACE,
    SOURCE_MEMO,
    SOURCE_E1,
    SOURCE_E2,
    SOURCE_E4,
    SOURCE_E6,
    SOURCE_UNIQUE,
  } = Source.character('1213')

  const righteousHeartStackMax = (e >= 1) ? 10 : 6
  const outroarStackCdValue = skill(e, 0.12, 0.132)
  const righteousHeartDmgValue = talent(e, 0.10, 0.11)

  const basicScaling = basic(e, 1.00, 1.10)
  const basicEnhanced1Scaling = basic(e, 2.60, 2.86)
  const basicEnhanced2Scaling = basic(e, 3.80, 4.18)
  const basicEnhanced3Scaling = basic(e, 5.00, 5.50)
  const ultScaling = ult(e, 3.00, 3.24)

  const ultHitMulti = ashblazingMulti([
    blast(0.30),
    blast(0.30),
    blast(0.40),
  ])
  // EX1 FUA hit splits
  const fuaHitMulti = ashblazingMulti([
    ...Array(5).fill(aoe(0.16)),
    aoe(0.20),
  ])

  const defaults = {
    basicEnhanced: 3,
    skillOutroarStacks: 4,
    talentRighteousHeartStacks: righteousHeartStackMax,
    e6ResPenStacks: 3,
    ex1DmgBuff: true,
  }

  const content: ContentDefinition<typeof defaults> = {
    ex1DmgBuff: {
      id: 'ex1DmgBuff',
      formItem: 'switch',
      text: 'EX1 DMG buff',
      content: betaContent,
      disabled: !ex1,
    },
    basicEnhanced: {
      id: 'basicEnhanced',
      formItem: 'slider',
      text: t(($) => $.Content.basicEnhanced.text),
      content: t(($) => $.Content.basicEnhanced.content, {
        basicScaling: precisionRound(100 * basicScaling),
        basicEnhanced1Scaling: precisionRound(100 * basicEnhanced1Scaling),
        basicEnhanced2Scaling: precisionRound(100 * basicEnhanced2Scaling),
        basicEnhanced3Scaling: precisionRound(100 * basicEnhanced3Scaling),
      }),
      min: 0,
      max: 3,
    },
    skillOutroarStacks: {
      id: 'skillOutroarStacks',
      formItem: 'slider',
      text: t(($) => $.Content.skillOutroarStacks.text),
      content: t(($) => $.Content.skillOutroarStacks.content, { outroarStackCdValue: precisionRound(100 * outroarStackCdValue) }),
      min: 0,
      max: 4,
    },
    talentRighteousHeartStacks: {
      id: 'talentRighteousHeartStacks',
      formItem: 'slider',
      text: t(($) => $.Content.talentRighteousHeartStacks.text),
      content: t(($) => $.Content.talentRighteousHeartStacks.content, { righteousHeartDmgValue: precisionRound(100 * righteousHeartDmgValue) }),
      min: 0,
      max: righteousHeartStackMax,
    },
    e6ResPenStacks: {
      id: 'e6ResPenStacks',
      formItem: 'slider',
      text: t(($) => $.Content.e6ResPenStacks.text),
      content: t(($) => $.Content.e6ResPenStacks.content),
      min: 0,
      max: 3,
      disabled: e < 6,
    },
  }

  return {
    content: () => Object.values(content),
    defaults: () => defaults,

    entityDeclaration: () => Object.values(ImbibitorLunaeEntities),
    entityDefinition: (action: OptimizerAction, context: OptimizerContext) => ({
      [ImbibitorLunaeEntities.ImbibitorLunae]: {
        primary: true,
        summon: false,
        memosprite: false,
      },
    }),

    actionDeclaration: () => ex1 ? [...ImbibitorLunaeAbilities, AbilityKind.FUA] : [...ImbibitorLunaeAbilities],
    actionDefinition: (action: OptimizerAction, context: OptimizerContext) => {
      const r = action.characterConditionals as Conditionals<typeof content>

      // Calculate basic scaling based on enhancement level
      const basicScalingValue = {
        0: basicScaling,
        1: basicEnhanced1Scaling,
        2: basicEnhanced2Scaling,
        3: basicEnhanced3Scaling,
      }[r.basicEnhanced] ?? basicScaling

      // Toughness damage scales with enhancement level
      const basicToughnessDmg = 10 + 10 * r.basicEnhanced

      return {
        [AbilityKind.BASIC]: {
          hits: [
            HitDefinitionBuilder.standardBasic()
              .damageElement(ElementTag.Imaginary)
              .atkScaling(basicScalingValue)
              .toughnessDmg(basicToughnessDmg)
              .skillPointsUsed(r.basicEnhanced)
              .build(),
          ],
        },
        [AbilityKind.ULT]: {
          hits: [
            HitDefinitionBuilder.standardUlt()
              .damageElement(ElementTag.Imaginary)
              .atkScaling(ultScaling)
              .toughnessDmg(20)
              .build(),
          ],
        },
        [AbilityKind.BREAK]: {
          hits: [
            HitDefinitionBuilder.standardBreak(ElementTag.Imaginary).build(),
          ],
        },
        ...(ex1
          ? {
            [AbilityKind.FUA]: {
              hits: [
                HitDefinitionBuilder.standardFua()
                  .damageType(DamageTag.BASIC | DamageTag.FUA)
                  .damageElement(ElementTag.Imaginary)
                  .atkScaling(5.00)
                  .toughnessDmg(10)
                  .build(),
              ],
            },
          }
          : {}),
      }
    },
    actionModifiers: () => [],

    precomputeEffectsContainer: (x: ComputedStatsContainer, action: OptimizerAction, context: OptimizerContext) => {
      const r = action.characterConditionals as Conditionals<typeof content>

      // Traces - CD when enemy is elemental weak
      x.buff(StatKey.CD, (context.enemyElementalWeak) ? 0.24 : 0, x.source(SOURCE_TRACE))

      // Skill - Outroar CD stacks
      x.buff(StatKey.CD, r.skillOutroarStacks * outroarStackCdValue, x.source(SOURCE_SKILL))

      // Talent - Righteous Heart DMG boost
      x.buff(StatKey.BOOST, r.talentRighteousHeartStacks * righteousHeartDmgValue, x.source(SOURCE_TALENT))

      // EX1 damage boost
      x.buff(StatKey.BOOST, ex1 && r.ex1DmgBuff ? 2.40 : 0, x.source(SOURCE_UNIQUE))

      // E6 - RES PEN for enhanced basic 3
      x.buff(
        StatKey.RES_PEN,
        (e >= 6 && r.basicEnhanced == 3) ? 0.20 * r.e6ResPenStacks : 0,
        x.actionKind(AbilityKind.BASIC).damageType(DamageTag.BASIC).source(SOURCE_E6),
      )
    },

    finalizeCalculations: (x: ComputedStatsContainer, action: OptimizerAction, context: OptimizerContext) => {
      const hitMulti = action.actionType === AbilityKind.FUA ? fuaHitMulti(context) : ultHitMulti(context)
      boostAshblazingAtkContainer(x, action, hitMulti)
    },
    newGpuFinalizeCalculations: (action: OptimizerAction, context: OptimizerContext) => {
      const hitMulti = action.actionType === AbilityKind.FUA ? fuaHitMulti(context) : ultHitMulti(context)
      return gpuBoostAshblazingAtkContainer(hitMulti, action)
    },
  }
}

const simulation = (): SimulationMetadata => ({
  leaderboardEnabled: true,
  parts: {
    [Parts.Body]: [
      Stats.CR,
      Stats.CD,
      Stats.ATK_P,
    ],
    [Parts.Feet]: [
      Stats.ATK_P,
      Stats.SPD,
    ],
    [Parts.PlanarSphere]: [
      Stats.ATK_P,
      Stats.Imaginary_DMG,
    ],
    [Parts.LinkRope]: [
      Stats.ATK_P,
    ],
  },
  substats: [
    Stats.CD,
    Stats.CR,
    Stats.ATK_P,
    Stats.ATK,
  ],
  errRopeEidolon: 0,
  comboTurnAbilities: [
    NULL_TURN_ABILITY_NAME,
    START_ULT,
    END_BASIC,
    DEFAULT_FUA,
    WHOLE_BASIC,
    WHOLE_BASIC,
    DEFAULT_FUA,
  ],
  relicSets: [
    [Sets.MusketeerOfWildWheat, Sets.MusketeerOfWildWheat],
    [Sets.GeniusOfBrilliantStars, Sets.GeniusOfBrilliantStars],
    [Sets.WastelanderOfBanditryDesert, Sets.WastelanderOfBanditryDesert],
    ...SPREAD_RELICS_4P_GENERAL_CONDITIONALS,
  ],
  ornamentSets: [
    Sets.RutilantArena,
    Sets.TengokuLivestream,
    ...SPREAD_ORNAMENTS_2P_GENERAL_CONDITIONALS,
  ],
  teammates: [
    {
      characterId: SparkleB1.id,
      lightCone: AGroundedAscent.id,
      characterEidolon: 0,
      lightConeSuperimposition: 1,
    },
    {
      characterId: RobinSummeretto.id,
      lightCone: RobinSummeretto.defaultLightCone,
      characterEidolon: 0,
      lightConeSuperimposition: 1,
    },
    {
      characterId: PermansorTerrae.id,
      lightCone: ThoughWorldsApart.id,
      characterEidolon: 0,
      lightConeSuperimposition: 1,
    },
  ],
  leaderboardTeams: [
    {
      teammates: [
        { characterId: SparkleB1.id, lightCones: [EarthlyEscapade.id, DanceDanceDance.id] },
        { characterId: Cipher.id, lightCones: [LiesAflutterInTheWind.id] },
        { characterId: PermansorTerrae.id, lightCones: [ThoughWorldsApart.id] },
      ],
    },
  ],
})

const scoring = (): ScoringMetadata => ({
  stats: {
    [Stats.ATK]: 0.75,
    [Stats.ATK_P]: 0.75,
    [Stats.DEF]: 0,
    [Stats.DEF_P]: 0,
    [Stats.HP]: 0,
    [Stats.HP_P]: 0,
    [Stats.SPD]: 0,
    [Stats.CR]: 1,
    [Stats.CD]: 1,
    [Stats.EHR]: 0,
    [Stats.RES]: 0,
    [Stats.BE]: 0,
  },
  parts: {
    [Parts.Body]: [
      Stats.CR,
      Stats.CD,
      Stats.EHR,
    ],
    [Parts.Feet]: [
      Stats.ATK_P,
      Stats.SPD,
    ],
    [Parts.PlanarSphere]: [
      Stats.ATK_P,
      Stats.Imaginary_DMG,
    ],
    [Parts.LinkRope]: [
      Stats.ATK_P,
      Stats.ERR,
    ],
  },
  presets: [
    PresetEffects.WASTELANDER_SET,
    PresetEffects.TENGOKU_SET,
    PresetEffects.fnAshblazingSet(8),
  ],
  defaultDamageType: DamageTag.BASIC,
  sortOption: SortOption.BASIC,
  hiddenColumns: [
    SortOption.SKILL,
    SortOption.DOT,
  ],
  simulation: simulation(),
  eidolonImage: 4,
})

const display = {
  imageCenter: {
    x: 1087,
    y: 979,
    z: 1.05,
  },
  showcaseColor: '#7dafb8',
}

export const ImbibitorLunae: CharacterConfig = {
  id: '1213',
  supportedExFlags: ExEidolon.EX1,
  defaultLightCone: BrighterThanTheSun.id,
  display,
  conditionals,
  get scoring() {
    return scoring()
  },
}
