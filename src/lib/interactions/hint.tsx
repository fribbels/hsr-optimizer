import { Flex } from '@mantine/core'
import { tNs } from 'lib/utils/i18nUtils'
import { Trans } from 'react-i18next'
import { type ReactElement } from 'types/components'

export type HintContent = {
  title: string,
  content: ReactElement,
}

const tHint = tNs('hint')

export const Hint = {
  ratingFilters: (): HintContent => {
    return {
      title: tHint(($) => $.RatingFilter.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.RatingFilter.p1)}</p>
          <p>{tHint(($) => $.RatingFilter.p2)}</p>
          <p>{tHint(($) => $.RatingFilter.p3)}</p>
        </Flex>
        /*
         Title: Rating filters,
         p1: Ehp - Effective HP, measuring how tanky a max level character is. Calculated using HP & DEF & damage reduction passives,
         p2: Basic / Skill / Ult / Fua (Follow-up attack) / Dot (Damage over time) - Skill damage calculations, based on the environmental factors in character passives / light cone passives / enemy options.
         p3: Heal / Shield - Other ability calculations, based on the environmental factors in character passives / light cone passives / enemy options.
         */
      ),
    };
  },

  comboFilters: (): HintContent => {
    return {
      title: tHint(($) => $.ComboFilters.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.ComboFilters.p1)}</p>
          <p>{tHint(($) => $.ComboFilters.p2)}</p>
        </Flex>
        /*
         Title: Combo rotation,
         p1: Define the ability rotation to measure Combo DMG. Rotations are defined with [ as the start of a turn, and ] as the end of a turn. See the Advanced Rotation menu and user guide for more details.
         p2: The "Presets" option allows you to disable the pre-processor if you so desire.
         */
      ),
    };
  },

  combatBuffs: (): HintContent => {
    return {
      title: tHint(($) => $.CombatBuffs.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.CombatBuffs.p1)}</p>
        </Flex>
        /*
         "Title": "Combat buffs",
         "p1": "Additional team buffs to apply to the calculations. Note that buffs from character / light cone self-buffs and passives and traces are already included in calculations."
         */
      ),
    };
  },

  statFilters: (): HintContent => {
    return {
      title: tHint(($) => $.StatFilters.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.StatFilters.p1)}</p>
          <p>{tHint(($) => $.StatFilters.p2)}</p>
          <p>{tHint(($) => $.StatFilters.p3)}</p>
        </Flex>
        /*
         "Title": "Stat filters",
         "p1": "Min (left) / Max (right) filters for character stats, inclusive. The optimizer will only show results within these ranges",
         "p2": "Stat abbreviations are ATK / HP / DEF / SPD / Crit Rate / Crit Damage / Effect Hit Rate / Effect RES / Break Effect",
         "p3": "NOTE: Ingame speed decimals are truncated so you may see speed values ingame higher than shown here. This is because the OCR importer can't detect the hidden decimals."
         */
      ),
    };
  },

  mainStats: (): HintContent => {
    return {
      title: tHint(($) => $.Mainstats.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.Mainstats.p1)}</p>
        </Flex>
        /*
         "Title": "Main stats",
         "p1": "Select main stats to use for optimization search. Multiple values can be selected for more options"
         */
      ),
    };
  },

  sets: (): HintContent => {
    return {
      title: tHint(($) => $.Sets.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.Sets.p1)}</p>
          <p>{tHint(($) => $.Sets.p2)}</p>
        </Flex>
        /*
         "Title": "Sets",
         "p1": "Select the relic and ornament sets to filter results by. Multiple sets can be selected for more options",
         "p2": "Set effects will be accounted for in calculations, use the Conditional set effects menu to customize which effects are active."
         */
      ),
    };
  },

  character: (): HintContent => {
    return {
      title: tHint(($) => $.Character.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.Character.p1)}</p>
        </Flex>
        /*
         "Title": "Character",
         "p1": "Select the character and eidolon. Character is assumed to be level 80 with maxed traces in optimization calcs."
         */
      ),
    };
  },

  characterPassives: (): HintContent => {
    return {
      title: tHint(($) => $.CharacterPassives.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.CharacterPassives.p1)}</p>
          <p>{tHint(($) => $.CharacterPassives.p2)}</p>
        </Flex>
        /*
         "Title": "Character passives",
         "p1": "Select the conditional effects to apply to the character.",
         "p2": "Effects that rely on combat stats or environment state will be applied by default, so only the options that require user input are listed here."
         */
      ),
    };
  },

  lightConePassives: (): HintContent => {
    return {
      title: tHint(($) => $.LightconePassives.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.LightconePassives.p1)}</p>
          <p>{tHint(($) => $.LightconePassives.p2)}</p>
        </Flex>
        /*
         "Title": "Light cone passives",
         "p1": "Select the conditional effects to apply to the light cone.",
         "p2": "Effects that rely on combat stats or environment state will be applied by default, so only the options that require user input are listed here."
         */
      ),
    };
  },

  lightCone: (): HintContent => {
    return {
      title: tHint(($) => $.Lightcone.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.Lightcone.p1)}</p>
          <p>{tHint(($) => $.Lightcone.p2)}</p>
        </Flex>
        /*
         "Title": "Light cone",
         "p1": "Select the light cone and superimposition. Light cone is assumed to be level 80 in optimization calcs.",
         "p2": "Superimposition and passive effects are applied under the Light cone passives panel."
         */
      ),
    };
  },

  actions: (): HintContent => {
    return {
      title: tHint(($) => $.Actions.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.Actions.p1)}</p>
          <p>{tHint(($) => $.Actions.p2)}</p>
          <p>{tHint(($) => $.Actions.p3)}</p>
          <p>{tHint(($) => $.Actions.p4)}</p>
        </Flex>
        /*
         "Title": "Actions",
         "p1": "Equip - Equip the selected relics from the grid onto the character",
         "p2": "Filter - Re-apply the search filters to existing results. Use this to narrow filters without restarting a search",
         "p3": "Pin build - Pin the currently selected row to the top of the grid. Use this to compare multiple builds more easily",
         "p4": "Clear pins - Clear all the builds that you pinned to the top of the grid"
         */
      ),
    };
  },

  builds: (): HintContent => {
    return {
      title: tHint(($) => $.Builds.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.Builds.p1)}</p>
          <p>{tHint(($) => $.Builds.p2)}</p>
        </Flex>
        /*
          Title: Builds
          p1: Save - Save the currently selected build as well as all the optimizer settings
          p2: Load - Load a saved build into the optimizer. This includes teammates, conditionals, and combo settings
        */
      ),
    };
  },

  optimizerOptions: (): HintContent => {
    return {
      title: tHint(($) => $.OptimizerOptions.Title), /* Optimizer options */
      content: (
        <Flex direction='column' gap={10}>
          <p>
            <Trans ns='hint' i18nKey={$ => $.OptimizerOptions.AllowEquipped}>
              <strong>Allow equipped relics</strong>
              - When enabled, the optimizer will allow using currently equipped by a character for the search. Otherwise equipped relics are excluded
            </Trans>
          </p>
          <p>
            <Trans ns='hint' i18nKey={$ => $.OptimizerOptions.PriorityFilter}>
              <strong>Character priority filter</strong>
              - When this option is enabled, the character may only steal relics from lower priority characters. The optimizer will ignore relics equipped by
              higher priority characters on the list. Change character ranks from the priority selector or by dragging them on the Characters page.
            </Trans>
          </p>
          <p>
            <Trans ns='hint' i18nKey={$ => $.OptimizerOptions.KeepCurrent}>
              <strong>Keep current relics</strong>
              - The character must use its currently equipped items, and the optimizer will try to fill in empty slots
            </Trans>
          </p>
          <p>
            <Trans ns='hint' i18nKey={$ => $.OptimizerOptions.Priority}>
              <strong>Priority</strong>
              - See: Character priority filter. Changing this setting will change the character's priority
            </Trans>
          </p>
          <p>
            <Trans ns='hint' i18nKey={$ => $.OptimizerOptions.Exclude}>
              <strong>Exclude</strong>
              - Select specific characters' equipped relics to exclude for the search. This setting overrides the priority filter
            </Trans>
          </p>
          <p>
            <Trans ns='hint' i18nKey={$ => $.OptimizerOptions.Enhance}>
              <strong>Enhance / rarity</strong>
              - Select the minimum enhance to search for and minimum stars for relics to include
            </Trans>
          </p>
          <p>
            <Trans ns='hint' i18nKey={$ => $.OptimizerOptions.BoostMain}>
              <strong>Boost main stat</strong>
              - Calculates relic mains stats as if they were this level (or their max if they can't reach this level) if they are currently below it. Substats
              are not changed accordingly, so builds with lower level relics may be stronger once you level them.
            </Trans>
          </p>
          <p>
            <Trans ns='hint' i18nKey={$ => $.OptimizerOptions.DPSMode}>
              <strong>DPS mode</strong>
              - Select whether the character should be the primary target for supportive buffs (Main DPS) or not (Sub DPS) for optimizer stat calculations
            </Trans>
          </p>
        </Flex>
      ),
    };
  },

  relics: (): HintContent => {
    return {
      title: tHint(($) => $.Relics.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.Relics.p1)}</p>
          <p>{tHint(($) => $.Relics.p2)}</p>
          <p>{tHint(($) => $.Relics.p3)}</p>
          <p>{tHint(($) => $.Relics.p4)}</p>
          <p>{tHint(($) => $.Relics.p5)}</p>
        </Flex>
        /*
         "Title": "Relics",
         "p1": "Note - Potential is a percent rating which compares a relic to the best possible +15 relic for the current character in the slot. This rating is based off the scoring algorithm weights. This means unrolled relics at +0 sometimes have a higher potential than existing +15 relics, because their possible rolls can go into the character's desired stats.",
         "p2": "Selected character: Score - The relic's current weight as defined by the scoring algorithm for the currently selected character",
         "p3": "Selected character: Average potential - The relic's potential weight if rolls went into the average weight of the relic's substats",
         "p4": "Selected character: Max potential - The relic's maximum potential weight if all future rolls went into the character's desired stats",
         "p5": "All characters: Max potential - The highest possible potential value of the relic, out of all characters in the game."
         */
      ),
    };
  },

  optimizationDetails: (): HintContent => {
    return {
      title: tHint(($) => $.OptimizationDetails.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.OptimizationDetails.p1)}</p>
          <p>{tHint(($) => $.OptimizationDetails.p2)}</p>
          <p>{tHint(($) => $.OptimizationDetails.p3)}</p>
          <p>{tHint(($) => $.OptimizationDetails.p4)}</p>
        </Flex>
        /*
         "Title": "Optimization details",
         "p1": "Shows how many relics are being used in the optimization search, after all filters are applied",
         "p2": "Perms - Number of permutations that need to be searched. Narrow your filters to reduce permutations & search time",
         "p3": "Searched - Number of permutations already searched",
         "p4": "Results - Number of displayed results that satisfy the stat filters"
         */
      ),
    };
  },

  enemyOptions: (): HintContent => {
    return {
      title: tHint(($) => $.EnemyOptions.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.EnemyOptions.p1)}</p>
          <p>{tHint(($) => $.EnemyOptions.p2)}</p>
          <p>{tHint(($) => $.EnemyOptions.p3)}</p>
          <p>{tHint(($) => $.EnemyOptions.p4)}</p>
          <p>{tHint(($) => $.EnemyOptions.p5)}</p>
          <p>{tHint(($) => $.EnemyOptions.p6)}</p>
          <p>{tHint(($) => $.EnemyOptions.p7)}</p>
        </Flex>
        /* Title: Enemy options
      p1: Level - Enemy level, affects enemy DEF calculations
      p2: Effect RES - Enemy effect RES. Effect res is used for calculations relating to DOT damage
      p3: Damage RES - Enemy elemental RES. RES is set to 0 when the enemy's elemental weakness is enabled.
      p4: Max toughness - Enemy's maximum toughness bar value. Affects calculations related to break damage.
      p5: Targets - Number of targets in the battle. The target enemy is always assumed to be in the center, and damage calculations are only for the single primary target.
      p6: Elemental weakness - Whether the enemy is weak to the character's type. Enabling this sets enemy elemental RES % to 0.
      p7: Weakness broken - Whether the enemy's toughness bar is broken. Affects damage calculations and certain character passives. */
      ),
    };
  },

  substatWeightFilter: (): HintContent => {
    return {
      title: tHint(($) => $.SubstatWeightFilter.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.SubstatWeightFilter.p1)}</p>
          <p>{tHint(($) => $.SubstatWeightFilter.p2)}</p>
          <p>{tHint(($) => $.SubstatWeightFilter.p3)}</p>
          <p>{tHint(($) => $.SubstatWeightFilter.p4)}</p>
        </Flex>
        /*
         "Title": "Substat weight filter",
         "p1": "This filter is used to reduce the number of permutations the optimizer has to process.",
         "p2": "It works by first scoring each relic per slot by the weights defined, then filtering by the number of weighted min rolls the relic has.",
         "p3": "Only relics that have more than the specified number of weighted rolls will be used for the optimization search.",
         "p4": "Note that setting the minimum rolls too low may result in some builds not being displayed, if the filter ends up excludes a key relic. Use this filter with caution, but on large searches it makes a large impact on reducing search time."
         */
      ),
    };
  },

  statDisplay: (): HintContent => {
    return {
      title: tHint(($) => $.StatDisplay.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.StatDisplay.p1)}</p>
          <p>{tHint(($) => $.StatDisplay.p2)}</p>
          <p>{tHint(($) => $.StatDisplay.p3)}</p>
        </Flex>
        /*
         "Title": "Stat and filter view",
         "p1": "This allows for switching between viewing results as Base stats vs Combat stats. Stat filters will also be applied to the selected view.",
         "p2": "Base stats - The stats as shown on the character's screen ingame, with no in-combat buffs applied.",
         "p3": "Combat stats - The character's stats with all stat modifiers in combat included: ability buffs, character & light cone passives, teammates, conditional set effects, etc."
         */
      ),
    };
  },

  valueColumns: (): HintContent => {
    return {
      title: tHint(($) => $.ValueColumns.Title),
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.ValueColumns.p1)}</p>
          <p>
            <b>{tHint(($) => $.ValueColumns.p2)}</b>
          </p>
          <p>{tHint(($) => $.ValueColumns.p3)}</p>
          <p>{tHint(($) => $.ValueColumns.p4)}</p>
          <p>{tHint(($) => $.ValueColumns.p5)}</p>
          <p>{tHint(($) => $.ValueColumns.p6)}</p>
        </Flex>
        /*
         "Title": "Value Columns",
         "p1": "You can optionally display a number of columns that assess the relative 'value' of a relic.",
         "p2": "Weight",
         "p3": "Weight columns assess the contribution of a particular relic to the overall letter grading of the selected recommendation character (if any).",
         "p4": "Weight can show the current value of a relic, the possible best case upgraded weight, or an 'average' weight that you're more likely to see",
         "p5": "Weight is useful to focus on a single character and see which relics might give them a higher letter grading.",
         "p6": "Potential",
         */
      ),
    };
  },

  relicInsight: (): HintContent => {
    const t = tNs('hint', 'RelicInsights')
    return {
      title: t(($) => $.Title), /* Relic Insight */
      content: (
        <Flex direction='column' gap={10}>
          <p>{t(($) => $.p1) /* When a relic is selected in the table above, you can choose an analysis to view a plot of. */}</p>
          <p>
            <Trans ns='hint' i18nKey={$ => $.RelicInsights.p2}>
              'Buckets' looks at how perfect this relic could be (with the best possible upgrade rolls) for each character, and buckets them into percentages.
              <br />
              If you hover over a character portrait you'll see the new stats and/or rolls necessary to reach the max potential of this relic.
              <br />
              ⚠️ Relics with missing substats may have misleadingly high buckets, as best-case upgrade analysis assumes the best new substat per character.
            </Trans>
          </p>
          <p>
            {
              t(($) => $.p4)
              /* Use the Maximum / Average toggle to switch between maximum and average potential. */
            }
          </p>
          <p>
            {
              t(($) => $.p3)
              /* 'Top 10' takes the top 10 characters that this relic could be best for, and shows the range of '% perfection' upgrading this relic could result in. */
            }
          </p>
        </Flex>
      ),
    };
  },

  relicLocation: (): HintContent => {
    return {
      title: tHint(($) => $.RelicLocation.Title), /* Relic Location */
      content: (
        <Flex direction='column' gap={10}>
          <p>{tHint(($) => $.RelicLocation.p1) /* When a relic is selected in the grid, its position in the ingame inventory is displayed here. */}</p>
          <p>
            {
              tHint(($) => $.RelicLocation.p2)
              /* If the set / part filters are active, apply those same filters ingame, then sort by Date Obtained (newest first) to find the relic. */
            }
          </p>

          <Flex direction='column'>
            <div>{tHint(($) => $.RelicLocation.p3) /* ⚠️Usage notes⚠️ */}</div>
            <ul>
              <li>{tHint(($) => $.RelicLocation.p4) /* This is only supported with Reliquary Archiver import */}</li>
              <li>
                {tHint(($) => $.RelicLocation.p5) /* If new relics were deleted or obtained since the last import, they must be re-scanned and imported */}
              </li>
              <li>
                {
                  tHint(($) => $.RelicLocation.p6)
                  /* Select the appropriate Inventory width setting to get accurate locations. The width depends on the ingame screen and menu width */
                }
              </li>
            </ul>
          </Flex>
        </Flex>
      ),
    };
  },

  locatorParams: (): HintContent => {
    return {
      title: tHint(($) => $.LocatorParams.Title), /* Relic Locator Options */
      content: (
        <Flex direction='column' gap={8}>
          <p>
            <Trans ns='hint' i18nKey={$ => $.LocatorParams.p1}>
              <strong>Inventory Width</strong>
              - Select the number of columns the inventory has ingame so that the relic locator can find your relic accurately
            </Trans>
          </p>
          <p>
            <Trans ns='hint' i18nKey={$ => $.LocatorParams.p2}>
              <strong>Auto Filter rows</strong>
              - Maximum number of rows before the relic locator applies a part/set filter to try and bring the searched relic closer to the top of your
              inventory
            </Trans>
          </p>
        </Flex>
      ),
    };
  },

  showcaseUid: (): HintContent => {
    const tRelicScorer = tNs('relicScorerTab')
    return {
      title: tRelicScorer(($) => $.SubmissionBar.Placeholder),
      content: <p>{tRelicScorer(($) => $.Header.WithoutVersion)}</p>,
    };
  },
}
