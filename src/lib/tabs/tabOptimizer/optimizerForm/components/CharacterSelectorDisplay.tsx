import {
  Flex,
  SegmentedControl,
  Select,
} from '@mantine/core'
import { CharacterConditionalsResolver } from 'lib/conditionals/resolver/characterConditionalsResolver'
import { Stats } from 'lib/constants/constants'
import { Hint } from 'lib/interactions/hint'
import { getAKeyName } from 'lib/optimization/engine/config/keys'
import { OutputTag } from 'lib/optimization/engine/config/tag'
import {
  type AbilityKind,
  AbilityMeta,
  AbilityToSortOption,
} from 'lib/optimization/rotation/turnAbilityConfig'
import {
  SortOption,
  type SortOptionKey,
} from 'lib/optimization/sortOptions'
import { Assets } from 'lib/rendering/assets'
import { getGameMetadata } from 'lib/state/gameMetadata'
import { useOptimizerRequestStore } from 'lib/stores/optimizerForm/useOptimizerRequestStore'
import { useOptimizerDisplayStore } from 'lib/stores/optimizerUI/useOptimizerDisplayStore'
import classes from 'lib/tabs/tabOptimizer/optimizerForm/components/CharacterSelectorDisplay.module.css'
import { RecommendedPresetsButton } from 'lib/tabs/tabOptimizer/optimizerForm/components/RecommendedPresetsButton'
import {
  optimizerTabDefaultGap,
  panelWidth,
} from 'lib/tabs/tabOptimizer/optimizerForm/grid/optimizerGridColumns'
import { switchToCharacter } from 'lib/tabs/tabOptimizer/optimizerForm/optimizerFormActions'
import { HeaderText } from 'lib/ui/HeaderText'
import { CharacterSelect } from 'lib/ui/selectors/CharacterSelect'
import { ExEidolonPill } from 'lib/ui/selectors/ExEidolonPill'
import { LightConeSelect } from 'lib/ui/selectors/LightConeSelect'
import { TooltipImage } from 'lib/ui/TooltipImage'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import iconClasses from 'style/icons.module.css'
import type { UniqueAbilityOwner } from 'types/uniqueAbility'
import { useShallow } from 'zustand/react/shallow'

const sortKeyToStat: Record<string, string> = {
  HP: Stats.HP,
  ATK: Stats.ATK,
  DEF: Stats.DEF,
  SPD: Stats.SPD,
  CR: Stats.CR,
  CD: Stats.CD,
  EHR: Stats.EHR,
  RES: Stats.RES,
  BE: Stats.BE,
  OHB: Stats.OHB,
  ERR: Stats.ERR,
}

export function handleResultSortSelectChange(val: SortOptionKey | null) {
  if (val == null) return
  useOptimizerRequestStore.getState().setResultSort(val)
}

export function CharacterSelectorDisplay() {
  const { t } = useTranslation(['optimizerTab', 'common'])
  const optimizerTabFocusCharacter = useOptimizerDisplayStore((s) => s.focusCharacterId)

  const optimizerTabFocusCharacterSelectModalOpen = useOptimizerDisplayStore((s) => s.characterSelectModalOpen)
  const setOptimizerTabFocusCharacterSelectModalOpen = useOptimizerDisplayStore((s) => s.setCharacterSelectModalOpen)

  const lightConeSelectModalOpen = useOptimizerDisplayStore((s) => s.lightConeSelectModalOpen)
  const setLightConeSelectModalOpen = useOptimizerDisplayStore((s) => s.setLightConeSelectModalOpen)

  const {
    characterId,
    characterEidolon,
    characterEx,
    lightCone,
    lightConeSuperimposition,
    resultsLimit,
    resultSort,
  } = useOptimizerRequestStore(
    useShallow((s) => ({
      characterId: s.characterId,
      characterEidolon: s.characterEidolon,
      characterEx: s.characterEx,
      lightCone: s.lightCone,
      lightConeSuperimposition: s.lightConeSuperimposition,
      resultsLimit: s.resultsLimit,
      resultSort: s.resultSort,
    })),
  )

  const eidolonOptions = useMemo(() =>
    Array.from({ length: 7 }, (_, i) => ({
      value: i,
      label: t(($) => $.EidolonNShort, {
        ns: 'common',
        eidolon: i,
      }),
    })), [t])

  const superimpositionOptions = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => ({
        value: i + 1,
        label: t(($) => $.SuperimpositionNShort, {
          ns: 'common',
          superimposition: i + 1,
        }),
      })),
    [t],
  )

  const resultLimitOptions = useMemo(() =>
    Array.from({ length: 11 }, (_, i) => 64 * Math.pow(2, i))
      .filter((v) => v <= 65536)
      .map((v) => ({
        value: v,
        label: t(($) => $.ResultLimitN, {
          limit: v,
        }),
      })), [t])

  const resultSortOptions = useMemo(() => { // `Sorted by ${key}`
    // Get available actions for the selected character
    let availableActions: string[] = []
    if (optimizerTabFocusCharacter && characterEidolon != null) {
      const characterConditionals = CharacterConditionalsResolver.get({
        characterId: optimizerTabFocusCharacter,
        characterEidolon: characterEidolon,
        characterEx,
      })
      availableActions = characterConditionals.actionDeclaration?.() ?? []
    }

    // Optimization group: COMBO always first, then EHP, plus any buff-category actions
    const optimizationOptions: { value: SortOptionKey, label: string }[] = [
      { value: SortOption.COMBO.key, label: t(($) => $.SortOptions.COMBO) },
    ]

    // Abilities group: individual ability damage/heal/shield options
    const abilityOptions: { value: SortOptionKey, label: string }[] = []

    const buffStat = optimizerTabFocusCharacter
      ? getGameMetadata().characters[optimizerTabFocusCharacter]?.scoringMetadata?.supportSimulation?.buffStat
      : undefined
    for (const action of availableActions) {
      const sortKey = AbilityToSortOption[action as AbilityKind]
      if (sortKey) {
        const sortOption = SortOption[sortKey]
        let label: string
        if (sortKey === SortOption.BUFF.key) {
          label = `Sorted by ${buffStat != null ? getAKeyName(buffStat) : ''} Buff`
        } else if (sortKey === SortOption.UNIQUE.key) {
          label = t(($) => $.SortOptions.UNIQUE[optimizerTabFocusCharacter as UniqueAbilityOwner], {
            defaultValue: t(($) => $.SortOptions.UNIQUE.Default),
          })
        } else {
          // @ts-ignore - BUFF key is handled above, not in i18n
          label = t(($) => $.SortOptions[sortOption.key])
        }

        const outputTag = AbilityMeta[action as AbilityKind]?.outputTag
        if (outputTag === OutputTag.BUFF) {
          optimizationOptions.push({ value: sortOption.key, label: label as string })
        } else {
          abilityOptions.push({ value: sortOption.key, label: label as string })
        }
      }
    }

    // EHP always in optimization
    optimizationOptions.push({ value: SortOption.EHP.key, label: t(($) => $.SortOptions.EHP) })

    const groups: { label: string, options: { value: SortOptionKey, label: string }[] }[] = [
      {
        label: t(($) => $.SortOptions.StatLabel),
        options: [
          { value: SortOption.HP.key, label: t(($) => $.SortOptions.HP) },
          { value: SortOption.ATK.key, label: t(($) => $.SortOptions.ATK) },
          { value: SortOption.DEF.key, label: t(($) => $.SortOptions.DEF) },
          { value: SortOption.SPD.key, label: t(($) => $.SortOptions.SPD) },
          { value: SortOption.CR.key, label: t(($) => $.SortOptions.CR) },
          { value: SortOption.CD.key, label: t(($) => $.SortOptions.CD) },
          { value: SortOption.EHR.key, label: t(($) => $.SortOptions.EHR) },
          { value: SortOption.RES.key, label: t(($) => $.SortOptions.RES) },
          { value: SortOption.BE.key, label: t(($) => $.SortOptions.BE) },
          { value: SortOption.OHB.key, label: t(($) => $.SortOptions.OHB) },
          { value: SortOption.ERR.key, label: t(($) => $.SortOptions.ERR) },
        ],
      },
    ]

    if (abilityOptions.length > 0) {
      groups.push({
        label: t(($) => $.SortOptions.AbilityLabel),
        options: abilityOptions,
      })
    }

    groups.push({
      label: t(($) => $.SortOptions.OptimizationLabel),
      options: optimizationOptions,
    })

    return { groups, optimizationKeys: new Set(optimizationOptions.map((o) => o.value)) }
  }, [t, optimizerTabFocusCharacter, characterEidolon, characterEx])

  const { groups: resultSortGroups, optimizationKeys } = resultSortOptions

  return (
    <Flex direction='column' gap={optimizerTabDefaultGap}>
      <Flex justify='space-between' align='center'>
        <HeaderText>{t(($) => $.CharacterSelector.Character) /* Character */}</HeaderText>
        <TooltipImage type={Hint.character()} />
      </Flex>
      <Flex direction='column' gap={optimizerTabDefaultGap}>
        <Flex align='center' gap={6}>
          <CharacterSelect
            value={characterId ?? null}
            onChange={(id) => {
              if (id) {
                switchToCharacter(id)
              }
            }}
            selectStyle={{ flex: 1, minWidth: 0 }}
            opened={optimizerTabFocusCharacterSelectModalOpen}
            onOpenChange={setOptimizerTabFocusCharacterSelectModalOpen}
            showIcon={false}
            clearable={false}
          />
          <ExEidolonPill
            characterId={characterId}
            mask={characterEx}
            onChange={(mask) => useOptimizerRequestStore.getState().setEx(mask)}
          />
        </Flex>
        <SegmentedControl
          fullWidth
          size='xs'
          value={String(characterEidolon ?? 0)}
          data={eidolonOptions.map((opt) => ({ value: String(opt.value), label: opt.label }))}
          onChange={(val) => useOptimizerRequestStore.getState().setEidolon(Number(val))}
        />
      </Flex>
      <Flex justify='space-between' align='center'>
        <HeaderText>{t(($) => $.CharacterSelector.Lightcone) /* Light cone */}</HeaderText>
        <TooltipImage type={Hint.lightCone()} />
      </Flex>
      <Flex direction='column' gap={optimizerTabDefaultGap}>
        <LightConeSelect
          value={lightCone ?? null}
          onChange={(id) => useOptimizerRequestStore.getState().setLightCone(id ?? undefined)}
          selectStyle={{ width: panelWidth }}
          characterId={optimizerTabFocusCharacter}
          opened={lightConeSelectModalOpen}
          onOpenChange={setLightConeSelectModalOpen}
        />
        <SegmentedControl
          fullWidth
          size='xs'
          value={String(lightConeSuperimposition ?? 1)}
          data={superimpositionOptions.map((opt) => ({ value: String(opt.value), label: opt.label }))}
          onChange={(val) => useOptimizerRequestStore.getState().setLightConeSuperimposition(Number(val))}
        />
      </Flex>

      <Flex justify='space-between' align='center' style={{ marginTop: 20 }}>
        <HeaderText>{t(($) => $.CharacterSelector.Presets) /* Presets */}</HeaderText>
      </Flex>

      <RecommendedPresetsButton />

      <Flex justify='space-between' align='center' style={{ marginTop: 20 }}>
        <HeaderText>{t(($) => $.CharacterSelector.Target) /* Optimization target */}</HeaderText>
      </Flex>

      <Select
        style={{ width: panelWidth }}
        data={resultLimitOptions.map((opt) => ({ value: String(opt.value), label: opt.label }))}
        value={resultsLimit != null ? String(resultsLimit) : null}
        onChange={(val) => {
          if (val != null) useOptimizerRequestStore.getState().setResultsLimit(Number(val))
        }}
        placeholder={t(($) => $.CharacterSelector.ResultsPlaceholder)} // 'Find top results'
        maxDropdownHeight={800}
      />

      <Select
        style={{ width: panelWidth }}
        data={resultSortGroups.map((group) => ({
          group: group.label,
          items: group.options.map((opt) => ({ value: opt.value, label: opt.label })),
        }))}
        renderOption={({ option }) => {
          const stat = sortKeyToStat[option.value]
          const isOptimization = optimizationKeys.has(option.value as SortOptionKey)
          return (
            <Flex align='center' gap={6}>
              {stat && <img src={Assets.getStatIcon(stat)} className={iconClasses.icon20} />}
              {isOptimization && <img src={Assets.getStatIcon('simScore')} className={iconClasses.icon20} />}
              <span>{option.label}</span>
            </Flex>
          )
        }}
        value={resultSort}
        onChange={(val) => handleResultSortSelectChange(val as SortOptionKey | null)}
        allowDeselect={false}
        maxDropdownHeight={900}
        classNames={{ dropdown: classes.sortTargetDropdown }}
        comboboxProps={{
          keepMounted: false,
          width: 'auto',
          styles: { groupLabel: { textAlign: 'center' } },
        }}
        placeholder={t(($) => $.CharacterSelector.TargetPlaceholder)} // 'Sorted by'
      />
    </Flex>
  )
}
