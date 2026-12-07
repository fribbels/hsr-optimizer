import {
  Button,
  CheckIcon,
  Combobox,
  Divider,
  Flex,
  Modal,
  MultiSelect,
  NumberInput,
} from '@mantine/core'
import {
  useForm,
  type UseFormReturnType,
} from '@mantine/form'
import { useMediaQuery } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import {
  Parts,
  Stats,
  SubStats,
} from 'lib/constants/constants'
import {
  OpenCloseIDs,
  useOpenClose,
} from 'lib/hooks/useOpenClose'
import classes from 'lib/overlays/modals/ScoringModal.module.css'
import { Assets } from 'lib/rendering/assets'
import { getGameMetadata } from 'lib/state/gameMetadata'
import { SaveState } from 'lib/state/saveState'
import { useGlobalStore } from 'lib/stores/app/appStore'
import {
  getScoringMetadata,
  useScoringStore,
} from 'lib/stores/scoring/scoringStore'
import { ColorizedLinkWithIcon } from 'lib/ui/ColorizedLink'
import { VerticalDivider } from 'lib/ui/Dividers'
import { CharacterSelect } from 'lib/ui/selectors/CharacterSelect'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import iconClasses from 'style/icons.module.css'
import type { CharacterId } from 'types/character'
import type { ScoringMetadata } from 'types/metadata'

const TitleDivider = (props: React.ComponentPropsWithoutRef<typeof Divider>) => <Divider my={10} {...props} />

type ScoringAlgorithmForm = Pick<ScoringMetadata, 'stats' | 'parts' | 'characterId'>

const panelWidth = 220

const statRenderOption: React.ComponentProps<typeof MultiSelect>['renderOption'] = ({ option, checked }) => (
  <Flex align='center' gap={10} justify='space-between' w='100%'>
    <Flex align='center' gap={10}>
      <img src={Assets.getStatIcon(String(option.value), true)} className={iconClasses.icon22} />
      {option.label}
    </Flex>
    {checked && <CheckIcon size={12} />}
  </Flex>
)

// Cleans up 0's to not show up on the form
// Uses empty string instead of null — react-number-format treats null as "use internal state"
// which causes stale values to persist when switching characters
function getScoringValuesForDisplay(scoringMetadata: ScoringMetadata): ScoringAlgorithmForm {
  const scoringMetadataForForm: ScoringAlgorithmForm = { ...scoringMetadata, stats: { ...scoringMetadata.stats } }
  for (const x of Object.entries(scoringMetadataForForm.stats)) {
    if (x[1] === 0) {
      // @ts-expect-error - Setting stat weight to '' for display (form shows empty instead of 0)
      scoringMetadataForForm.stats[x[0]] = ''
    }
  }
  return scoringMetadataForForm
}

function StatValueRow({ stat, form }: { stat: SubStats, form: UseFormReturnType<ScoringAlgorithmForm> }) {
  const { t } = useTranslation('common')
  const label = t(($) => $.ReadableStats[stat])
  return (
    <Flex className={classes.statRow} align='center' gap={5}>
      <NumberInput
        className={classes.weightInput}
        aria-label={label}
        hideControls
        min={0}
        max={1}
        {...form.getInputProps(`stats.${stat}`)}
      />
      <Flex>
        <img src={Assets.getStatIcon(stat)} className={classes.statIcon} alt='' />
        <div className={classes.statText}>{label}</div>
      </Flex>
    </Flex>
  )
}

function ResetAllCharactersButton({ focusCharacter, form }: {
  focusCharacter: CharacterId | null | undefined,
  form: UseFormReturnType<ScoringAlgorithmForm>,
}) {
  const { t } = useTranslation('modals')
  const { t: tCommon } = useTranslation('common')

  const resetAllCharacters = () => {
    useScoringStore.getState().setScoringMetadataOverrides({})
    SaveState.delayedSave()

    // Update form values for current screen
    if (focusCharacter) {
      const defaults = getGameMetadata().characters[focusCharacter].scoringMetadata
      form.setValues(getScoringValuesForDisplay(defaults))
    }
  }

  return (
    <Button
      color='red'
      onClick={() =>
        modals.openConfirmModal({
          title: t(($) => $.Scoring.ResetAllConfirm.Title),
          children: t(($) => $.Scoring.ResetAllConfirm.Description),
          labels: { confirm: tCommon(($) => $.Yes), cancel: tCommon(($) => $.No) },
          centered: true,
          onConfirm: resetAllCharacters,
        })}
    >
      {t(($) => $.Scoring.Footer.ResetAll) /* Reset all characters */}
    </Button>
  )
}

export function ScoringModal() {
  const { close: closeScoringModal, isOpen: isOpenScoringModal } = useOpenClose(OpenCloseIDs.SCORING_MODAL)
  const { t } = useTranslation('modals')
  const compact = useMediaQuery('(max-width: 65em)', undefined, { getInitialValueInEffect: false })

  return (
    <Modal
      opened={isOpenScoringModal}
      size={1000}
      centered
      fullScreen={compact}
      title={compact ? t(($) => $.Scoring.StatWeightsHeader) : undefined}
      onClose={closeScoringModal}
    >
      {isOpenScoringModal && <ScoringModalContent close={closeScoringModal} compact={compact} />}
    </Modal>
  )
}

function ScoringModalContent({ close, compact }: { close: () => void, compact: boolean }) {
  const { t } = useTranslation('modals')
  const { t: tCommon } = useTranslation('common')

  const scoringAlgorithmForm = useForm<ScoringAlgorithmForm>({
    initialValues: {
      stats: {} as ScoringAlgorithmForm['stats'],
      parts: {} as ScoringAlgorithmForm['parts'],
      characterId: '' as CharacterId,
    },
  })

  const scoringAlgorithmFocusCharacter = useGlobalStore((s) => s.scoringAlgorithmFocusCharacter)
  const setScoringAlgorithmFocusCharacter = useGlobalStore((s) => s.setScoringAlgorithmFocusCharacter)

  function characterSelectorChange(id: CharacterId | null) {
    setScoringAlgorithmFocusCharacter(id)
  }

  useEffect(() => {
    const id = scoringAlgorithmFocusCharacter
    if (id) {
      const scoringMetadata = getScoringValuesForDisplay(getScoringMetadata(id))
      scoringMetadata.characterId = id
      scoringAlgorithmForm.setValues(scoringMetadata)
    }
  }, [scoringAlgorithmFocusCharacter])

  function onModalOk() {
    const values = scoringAlgorithmForm.getValues()
    onFinish(values)
    close()
  }

  const onFinish = (scoringMetadata: Partial<ScoringMetadata>) => {
    if (!scoringAlgorithmFocusCharacter) return

    const stats = { ...scoringMetadata.stats! }
    for (const stat of SubStats) {
      if (typeof stats[stat] !== 'number') {
        stats[stat] = 0
      }
    }
    stats[Stats.ATK_P] = stats[Stats.ATK]
    stats[Stats.DEF_P] = stats[Stats.DEF]
    stats[Stats.HP_P] = stats[Stats.HP]

    useScoringStore.getState().updateCharacterOverrides(scoringAlgorithmFocusCharacter, { ...scoringMetadata, stats })
    SaveState.delayedSave()
  }

  const handleResetDefault = () => {
    if (!scoringAlgorithmFocusCharacter) return

    useScoringStore.getState().clearCharacterOverrides(scoringAlgorithmFocusCharacter)

    const defaults = getGameMetadata().characters[scoringAlgorithmFocusCharacter].scoringMetadata
    scoringAlgorithmForm.setValues(getScoringValuesForDisplay(defaults))
    SaveState.delayedSave()
  }

  const previewSrc = scoringAlgorithmFocusCharacter ? Assets.getCharacterPreviewById(scoringAlgorithmFocusCharacter) : Assets.getBlank()

  const defaultGap = 5
  const selectWidth = '100%'
  const cancelButton = (
    <Button variant='default' onClick={close}>
      {tCommon(($) => $.Cancel)}
    </Button>
  )

  return (
    <div className={compact ? classes.compact : undefined}>
      <div>
        {!compact && <TitleDivider label={t(($) => $.Scoring.StatWeightsHeader)} labelPosition='center' />}

        <Flex gap={20} className={classes.formColumns}>
          <Flex direction='column' gap={5}>
            <CharacterSelect
              label={t(($) => $.EditCharacter.Character)}
              value={scoringAlgorithmForm.getValues().characterId || null}
              onChange={characterSelectorChange}
              showIcon={false}
              clearable={false}
            />
            {!compact && (
              <div className={classes.previewContainer} style={{ height: 230, width: panelWidth }}>
                <img src={previewSrc} style={{ width: panelWidth }} alt='' />
              </div>
            )}
          </Flex>

          {!compact && <VerticalDivider />}

          <Flex direction='column' style={{ flex: 1 }}>
            <Flex justify='space-between'>
              <Flex direction='column' gap={defaultGap * 2} w='100%'>
                <Flex direction='column' gap={1}>
                  <div className={classes.partLabel}>
                    {tCommon(($) => $.Parts.Body)}
                  </div>
                  <MultiSelect
                    className={classes.partMultiSelect}
                    clearable
                    style={{ width: selectWidth }}
                    placeholder={tCommon(($) => $.Parts.Body)}
                    renderOption={statRenderOption}
                    data={[
                      { value: Stats.HP_P, label: tCommon(($) => $.Stats[Stats.HP_P]) },
                      { value: Stats.ATK_P, label: tCommon(($) => $.Stats[Stats.ATK_P]) },
                      { value: Stats.DEF_P, label: tCommon(($) => $.Stats[Stats.DEF_P]) },
                      { value: Stats.CR, label: tCommon(($) => $.Stats[Stats.CR]) },
                      { value: Stats.CD, label: tCommon(($) => $.Stats[Stats.CD]) },
                      { value: Stats.OHB, label: tCommon(($) => $.Stats[Stats.OHB]) },
                      { value: Stats.EHR, label: tCommon(($) => $.Stats[Stats.EHR]) },
                    ]}
                    {...scoringAlgorithmForm.getInputProps(`parts.${Parts.Body}`)}
                  />
                </Flex>

                <Flex direction='column' gap={1}>
                  <div className={classes.partLabel}>
                    {tCommon(($) => $.Parts.Feet)}
                  </div>
                  <MultiSelect
                    className={classes.partMultiSelect}
                    clearable
                    style={{ width: selectWidth }}
                    placeholder={tCommon(($) => $.Parts.Feet)}
                    renderOption={statRenderOption}
                    data={[
                      { value: Stats.HP_P, label: tCommon(($) => $.Stats[Stats.HP_P]) },
                      { value: Stats.ATK_P, label: tCommon(($) => $.Stats[Stats.ATK_P]) },
                      { value: Stats.DEF_P, label: tCommon(($) => $.Stats[Stats.DEF_P]) },
                      { value: Stats.SPD, label: tCommon(($) => $.Stats[Stats.SPD]) },
                    ]}
                    {...scoringAlgorithmForm.getInputProps(`parts.${Parts.Feet}`)}
                  />
                </Flex>

                <Flex direction='column' gap={1}>
                  <div className={classes.partLabel}>
                    {tCommon(($) => $.Parts.PlanarSphere)}
                  </div>
                  <MultiSelect
                    className={classes.partMultiSelect}
                    clearable
                    style={{ width: selectWidth }}
                    placeholder={tCommon(($) => $.Parts.PlanarSphere)}
                    maxDropdownHeight={400}
                    renderOption={statRenderOption}
                    data={[
                      { value: Stats.HP_P, label: tCommon(($) => $.Stats[Stats.HP_P]) },
                      { value: Stats.ATK_P, label: tCommon(($) => $.Stats[Stats.ATK_P]) },
                      { value: Stats.DEF_P, label: tCommon(($) => $.Stats[Stats.DEF_P]) },
                      { value: Stats.Physical_DMG, label: tCommon(($) => $.Stats[Stats.Physical_DMG]) },
                      { value: Stats.Fire_DMG, label: tCommon(($) => $.Stats[Stats.Fire_DMG]) },
                      { value: Stats.Ice_DMG, label: tCommon(($) => $.Stats[Stats.Ice_DMG]) },
                      { value: Stats.Lightning_DMG, label: tCommon(($) => $.Stats[Stats.Lightning_DMG]) },
                      { value: Stats.Wind_DMG, label: tCommon(($) => $.Stats[Stats.Wind_DMG]) },
                      { value: Stats.Quantum_DMG, label: tCommon(($) => $.Stats[Stats.Quantum_DMG]) },
                      { value: Stats.Imaginary_DMG, label: tCommon(($) => $.Stats[Stats.Imaginary_DMG]) },
                    ]}
                    {...scoringAlgorithmForm.getInputProps(`parts.${Parts.PlanarSphere}`)}
                  />
                </Flex>

                <Flex direction='column' gap={1}>
                  <div className={classes.partLabel}>
                    {tCommon(($) => $.Parts.LinkRope)}
                  </div>
                  <MultiSelect
                    className={classes.partMultiSelect}
                    clearable
                    style={{ width: selectWidth }}
                    placeholder={tCommon(($) => $.Parts.LinkRope)}
                    renderOption={statRenderOption}
                    data={[
                      { value: Stats.HP_P, label: tCommon(($) => $.Stats[Stats.HP_P]) },
                      { value: Stats.ATK_P, label: tCommon(($) => $.Stats[Stats.ATK_P]) },
                      { value: Stats.DEF_P, label: tCommon(($) => $.Stats[Stats.DEF_P]) },
                      { value: Stats.BE, label: tCommon(($) => $.Stats[Stats.BE]) },
                      { value: Stats.ERR, label: tCommon(($) => $.Stats[Stats.ERR]) },
                    ]}
                    {...scoringAlgorithmForm.getInputProps(`parts.${Parts.LinkRope}`)}
                  />
                </Flex>
              </Flex>
            </Flex>
          </Flex>

          {!compact && <VerticalDivider />}

          <Flex direction='column' gap={3}>
            <StatValueRow stat={Stats.ATK} form={scoringAlgorithmForm} />
            <StatValueRow stat={Stats.HP} form={scoringAlgorithmForm} />
            <StatValueRow stat={Stats.DEF} form={scoringAlgorithmForm} />
            <StatValueRow stat={Stats.SPD} form={scoringAlgorithmForm} />
            <StatValueRow stat={Stats.CR} form={scoringAlgorithmForm} />
            <StatValueRow stat={Stats.CD} form={scoringAlgorithmForm} />
            <StatValueRow stat={Stats.EHR} form={scoringAlgorithmForm} />
            <StatValueRow stat={Stats.RES} form={scoringAlgorithmForm} />
            <StatValueRow stat={Stats.BE} form={scoringAlgorithmForm} />
          </Flex>
        </Flex>

        <Divider
          className={classes.bottomDivider}
          label={
            <span style={{ fontSize: 15 }}>
              <ColorizedLinkWithIcon
                text={'How are substat weights used?' /* Hardcoded — label still in flux, skip i18n for now */}
                linkIcon={true}
                url='https://github.com/fribbels/hsr-optimizer/blob/main/docs/guides/en/stat-score.md'
              />
            </span>
          }
          labelPosition='center'
        />
      </div>
      <Flex justify='flex-end' gap={8} className={classes.footerActions}>
        {!compact && cancelButton}
        <Button key='default' variant='default' onClick={handleResetDefault}>
          {t(($) => $.Scoring.Footer.Reset) /* Reset to default */}
        </Button>
        <ResetAllCharactersButton key='resetAll' focusCharacter={scoringAlgorithmFocusCharacter} form={scoringAlgorithmForm} />
        {compact && cancelButton}
        <Button key='submit' onClick={onModalOk}>
          {t(($) => $.Scoring.Footer.Save) /* Save changes */}
        </Button>
      </Flex>
    </div>
  )
}
