import {
  Button,
  ColorInput,
  Flex,
  Menu,
  SegmentedControl,
} from '@mantine/core'
import {
  IconCamera,
  IconCheck,
  IconChevronDown,
  IconCircleHalf2,
  IconDownload,
  IconEdit,
  IconMoon,
  IconPalette,
  IconSettings,
  IconSun,
  IconX,
} from '@tabler/icons-react'
import i18next from 'i18next'
import { ShowcaseSource } from 'lib/characterPreview/CharacterPreviewComponents'
import {
  buildCardBgPipelineConfig,
  DEFAULT_SHOWCASE_COLOR,
  resolveShowcaseTheme,
} from 'lib/characterPreview/color/showcaseColorService'
import { editShowcasePreferences } from 'lib/characterPreview/customization/showcaseCustomizationController'
import classes from 'lib/characterPreview/customization/ShowcaseCustomizationSidebar.module.css'
import {
  getShowcasePreset,
  ShowcasePreset,
} from 'lib/characterPreview/debugVisualConfigStore'
import { resolveEffectiveDeprioritizeBuffs } from 'lib/characterPreview/showcaseDerivedData'
import { ShowcaseSection } from 'lib/characterPreview/ShowcaseSection'
import { useSimPreview } from 'lib/characterPreview/useSimScoringHooks'
import {
  ShowcaseColorMode,
  Stats,
} from 'lib/constants/constants'
import { SavedSessionKeys } from 'lib/constants/constantsSession'
import {
  cardTotalW,
  defaultGap,
  defaultPadding,
} from 'lib/constants/constantsUi'
import { buildSpdPresetOptions } from 'lib/constants/spdPresetConfig'
import {
  OpenCloseIDs,
  setOpen,
} from 'lib/hooks/useOpenClose'
import { useScoringMetadata } from 'lib/hooks/useScoringMetadata'
import { useScreenshotAction } from 'lib/hooks/useScreenshotAction'
import { Assets } from 'lib/rendering/assets'
import { configTypeForScoringType } from 'lib/scoring/scoringConfig'
import {
  isSimScoreMode,
  ScoringType,
} from 'lib/scoring/scoringConfig'
import { getGameMetadata } from 'lib/state/gameMetadata'
import { SaveState } from 'lib/state/saveState'
import { useGlobalStore } from 'lib/stores/app/appStore'
import {
  getScoringMetadata,
  useScoringStore,
} from 'lib/stores/scoring/scoringStore'
import { AppPages } from 'lib/tabs/navigation/constants'
import { useCharacterTabStore } from 'lib/tabs/tabCharacters/useCharacterTabStore'
import {
  getSelectedCharacter,
  useShowcaseTabStore,
} from 'lib/tabs/tabShowcase/useShowcaseTabStore'
import { ComboboxNumberInput } from 'lib/ui/ComboboxNumberInput'
import { HeaderText } from 'lib/ui/HeaderText'
import { ScreenshotAction } from 'lib/utils/screenshotUtils'
import React, {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { type CharacterId } from 'types/character'
import { ScoringConfigType } from 'types/metadata'

interface ShowcaseCustomizationSidebarProps {
  id: string
  source: ShowcaseSource
  compact: boolean
  zoomControl?: React.ReactNode
  characterId: CharacterId
  scoringType: ScoringType
  seedColor: string
  effectiveColorMode: ShowcaseColorMode
  portraitSwatches: string[]
  onEditCharacter?: () => void
  onEditPortrait?: () => void
}

export const ShowcaseCustomizationSidebar = memo(function ShowcaseCustomizationSidebar({
  id,
  source,
  compact,
  zoomControl,
  characterId,
  scoringType,
  seedColor,
  effectiveColorMode,
  portraitSwatches,
  onEditCharacter,
  onEditPortrait,
}: ShowcaseCustomizationSidebarProps) {
  const { t } = useTranslation('charactersTab', { keyPrefix: 'CharacterPreview' })
  if (source === ShowcaseSource.BUILDS_MODAL || source === ShowcaseSource.LEADERBOARD || source === ShowcaseSource.TEAM) return null

  return (
    <Flex
      direction='column'
      className={`${classes.sidebarContainer} ${compact ? classes.compact : ''}`}
      style={{ '--sidebar-offset': `${cardTotalW + defaultGap}px` } as React.CSSProperties}
    >
      <ShowcaseCardActions id={id} compact={compact} zoomControl={zoomControl} onEditCharacter={onEditCharacter} onEditPortrait={onEditPortrait} />
      <ShowcaseSection title={t(($) => $.ScoringSidebar.Stats.Header)} openByDefault={!compact} helpLink={<ScoringGuideLink />}>
        <ScoringPanel characterId={characterId} scoringType={scoringType} source={source} />
      </ShowcaseSection>
      <ShowcaseSection title={t(($) => $.CustomizationSidebar.Label)} openByDefault={false}>
        <CustomizationPanel
          id={id}
          characterId={characterId}
          seedColor={seedColor}
          effectiveColorMode={effectiveColorMode}
          portraitSwatches={portraitSwatches}
          source={source}
        />
      </ShowcaseSection>
    </Flex>
  )
})

function ScoringGuideLink() {
  const { t } = useTranslation('charactersTab', { keyPrefix: 'CharacterPreview.ScoringSidebar.Stats' })
  return (
    <a
      href='https://github.com/fribbels/hsr-optimizer/blob/main/docs/guides/en/score-customization.md'
      target='_blank'
      className={classes.helpLink}
      rel='noreferrer'
      aria-label={t(($) => $.GuideLink)}
    >
      <img src={Assets.getQuestion()} className={classes.helpIcon} alt='' />
    </a>
  )
}

// =============================================================================

const ShowcaseCardActions = memo(function ShowcaseCardActions({ id, onEditCharacter, onEditPortrait, compact, zoomControl }: {
  id: string,
  onEditCharacter?: () => void,
  onEditPortrait?: () => void,
  compact: boolean,
  zoomControl?: React.ReactNode,
}) {
  const { activeAction, trigger: screenshot } = useScreenshotAction(id)
  const { t } = useTranslation('relicScorerTab')
  const editMenu = onEditCharacter && onEditPortrait && <ShowcaseEditMenu onEditCharacter={onEditCharacter} onEditPortrait={onEditPortrait} />

  return (
    <Flex direction='column' gap={6} style={cardStyle} className={compact ? classes.compactActions : undefined}>
      {compact && <CompactCardControls editMenu={editMenu} zoomControl={zoomControl} />}
      <div className={classes.cardActions}>
        <Button
          aria-label={t(($) => $.CopyScreenshot)}
          loading={activeAction === ScreenshotAction.Clipboard}
          disabled={activeAction != null}
          onClick={() => screenshot(ScreenshotAction.Clipboard, getActiveCharacterName())}
          className={classes.actionButton}
          style={{ height: 'auto' }}
        >
          <IconCamera size={18} />
        </Button>
        <Button
          aria-label={t(($) => $.DownloadScreenshot)}
          loading={activeAction === ScreenshotAction.Download}
          disabled={activeAction != null}
          onClick={() => screenshot(ScreenshotAction.Download, getActiveCharacterName())}
          className={classes.actionButton}
          style={{ height: 'auto' }}
        >
          <IconDownload size={18} />
        </Button>
      </div>
    </Flex>
  )
})

function CompactCardControls({ editMenu, zoomControl }: { editMenu: React.ReactNode, zoomControl?: React.ReactNode }) {
  if (!zoomControl) return editMenu
  return <div className={classes.cardActions}>{zoomControl}{editMenu}</div>
}

function ShowcaseEditMenu({ onEditCharacter, onEditPortrait }: {
  onEditCharacter: () => void,
  onEditPortrait: () => void,
}) {
  const { t } = useTranslation('relicScorerTab', { keyPrefix: 'MobileCard' })
  const { t: tCharacter } = useTranslation('charactersTab', { keyPrefix: 'CharacterPreview' })
  return (
    <Menu position='bottom-end' styles={{ item: { minHeight: 44, fontSize: 16, paddingInline: 14 } }}>
      <Menu.Target>
        <Button size='xs' variant='default' leftSection={<IconEdit size={16} />} rightSection={<IconChevronDown size={14} />}>
          {t(($) => $.Edit)}
        </Button>
      </Menu.Target>
      <Menu.Dropdown miw={160}>
        <Menu.Item onClick={onEditCharacter}>{tCharacter(($) => $.EditCharacter)}</Menu.Item>
        <Menu.Item onClick={onEditPortrait}>{tCharacter(($) => $.EditPortrait)}</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}

// =============================================================================

const ScoringPanel = memo(function ScoringPanel({ characterId, scoringType, source }: {
  characterId: CharacterId,
  scoringType: ScoringType,
  source: ShowcaseSource,
}) {
  const { t: tScoring } = useTranslation('charactersTab', { keyPrefix: 'CharacterPreview.ScoringSidebar' })
  const showcasePreciseSpd = useGlobalStore((s) => s.savedSession.showcasePreciseSpd)
  const spdBenchmark = useShowcaseTabStore((s) => s.showcaseTemporaryOptionsByCharacter[characterId]?.spdBenchmark)
  const scoringMetadata = useScoringMetadata(characterId)
  const spdValue = scoringMetadata.stats[Stats.SPD]
  const deprioritizeBuffs = scoringMetadata.simulation
    ? resolveEffectiveDeprioritizeBuffs(characterId, scoringMetadata.simulation)
    : false

  function onSpdPrecisionChange(preciseSpd: boolean) {
    useGlobalStore.getState().setSavedSessionKey(SavedSessionKeys.showcasePreciseSpd, preciseSpd)
    SaveState.delayedSave()
  }

  function onSpdValueChange(value: number) {
    useScoringStore.getState().updateCharacterOverrides(characterId, { stats: { [Stats.SPD]: value } })
    SaveState.delayedSave()
  }

  function onSpdBenchmarkChange(value: number | undefined) {
    useShowcaseTabStore.getState().setSpdBenchmark(characterId, value === -1 ? undefined : value)
  }

  function onDeprioritizeBuffsChange(value: boolean) {
    const meta = getScoringMetadata(characterId)
    if (meta?.simulation) {
      useScoringStore.getState().updateScoringConfigOverride(characterId, ScoringConfigType.DPS, { deprioritizeBuffs: value })
      SaveState.delayedSave()
    }
  }

  function onTraceClick() {
    useGlobalStore.getState().setStatTracesDrawerFocusCharacter(characterId)
    setOpen(OpenCloseIDs.TRACES_DRAWER)
  }

  const { spdPrecisionOptions, spdWeightOptions, buffPriorityOptions } = useMemo(() => ({
    spdPrecisionOptions: [
      { value: false, label: tScoring(($) => $.SpdPrecision.Low) /* '.0' */ },
      { value: true, label: tScoring(($) => $.SpdPrecision.High) /* '.000' */ },
    ],
    spdWeightOptions: [
      { value: 1, label: tScoring(($) => $.SpdWeight.Max) /* '100%' */ },
      { value: 0, label: tScoring(($) => $.SpdWeight.Min) /* '0%' */ },
    ],
    buffPriorityOptions: [
      { value: false, label: tScoring(($) => $.BuffPriority.High) /* 'Main' */ },
      { value: true, label: tScoring(($) => $.BuffPriority.Low) /* 'Sub' */ },
    ],
  }), [tScoring])

  return (
    <Flex direction='column' gap={6}>
      {scoringType === ScoringType.DPS_SCORE && (
        <>
          <HeaderText className={classes.headerCenteredMb}>
            {tScoring(($) => $.BuffPriority.Header) /* DPS mode */}
          </HeaderText>
          <SegmentedControl
            data={buffPriorityOptions.map((o) => ({ label: o.label, value: String(o.value) }))}
            fullWidth
            value={String(deprioritizeBuffs)}
            onChange={(value) => onDeprioritizeBuffsChange(value === 'true')}
          />
        </>
      )}

      {scoringType !== ScoringType.NONE && (
        <>
          <HeaderText className={classes.headerCenteredMb}>
            {tScoring(($) => $.SpdWeight.Header) /* SPD weight */}
          </HeaderText>
          <SegmentedControl
            data={spdWeightOptions.map((o) => ({ label: o.label, value: String(o.value) }))}
            fullWidth
            value={String(spdValue)}
            onChange={(value) => onSpdValueChange(Number(value))}
          />
        </>
      )}

      <HeaderText className={classes.headerCenteredMb}>
        {tScoring(($) => $.SpdPrecision.Header) /* SPD precision */}
      </HeaderText>
      <SegmentedControl
        data={spdPrecisionOptions.map((o) => ({ label: o.label, value: String(o.value) }))}
        fullWidth
        value={String(showcasePreciseSpd)}
        onChange={(value) => onSpdPrecisionChange(value === 'true')}
      />

      {isSimScoreMode(scoringType) && (
        <>
          <HeaderText className={classes.headerCenteredMb}>
            {tScoring(($) => $.BenchmarkSpd.Header) /* SPD benchmark */}
          </HeaderText>
          <SpdBenchmarkCombobox
            spdBenchmark={spdBenchmark}
            onSpdBenchmarkChange={onSpdBenchmarkChange}
            scoringType={scoringType}
          />
        </>
      )}

      <HeaderText className={classes.headerCenteredMb}>{tScoring(($) => $.Stats.Options)}</HeaderText>
      <Button
        leftSection={<IconSettings size={16} />}
        onClick={() => {
          useGlobalStore.getState().setScoringAlgorithmFocusCharacter(characterId)
          setOpen(OpenCloseIDs.SCORING_MODAL)
        }}
        variant='default'
      >
        {tScoring(($) => $.Stats.WeightsButton) /* Weights */}
      </Button>

      <Button
        leftSection={<IconSettings size={16} />}
        onClick={onTraceClick}
        variant='default'
      >
        {tScoring(($) => $.Stats.ButtonText) /* Traces */}
      </Button>
    </Flex>
  )
})

// =============================================================================

const CustomizationPanel = memo(function CustomizationPanel({
  id,
  characterId,
  seedColor,
  effectiveColorMode,
  portraitSwatches,
  source,
}: {
  id: string,
  characterId: CharacterId,
  seedColor: string,
  effectiveColorMode: ShowcaseColorMode,
  portraitSwatches: string[],
  source: ShowcaseSource,
}) {
  const { t: tCustomization } = useTranslation('charactersTab', { keyPrefix: 'CharacterPreview.CustomizationSidebar' })
  const showcaseDarkMode = useGlobalStore((s) => s.savedSession.showcaseDarkMode)
  const showcasePreset = useGlobalStore((s) => s.savedSession.showcasePreset)
  const showcaseUID = useGlobalStore((s) => s.savedSession.showcaseUID)
  const showcaseL2D = useGlobalStore((s) => s.savedSession.showcaseL2D)
  const disableSpine = getGameMetadata().characters[characterId]?.disableSpine ?? false

  // setState-during-render (React 19): syncs local drag color to external seedColor without an extra effect render.
  const [localColor, setLocalColor] = useState(seedColor)
  const [prevSeedColor, setPrevSeedColor] = useState(seedColor)
  if (seedColor !== prevSeedColor) {
    setPrevSeedColor(seedColor)
    setLocalColor(seedColor)
  }

  const characterIdRef = useRef(characterId)
  characterIdRef.current = characterId
  const portraitSwatchesRef = useRef(portraitSwatches)
  portraitSwatchesRef.current = portraitSwatches
  const localColorRef = useRef(localColor)
  localColorRef.current = localColor
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      if (!(document.activeElement instanceof HTMLElement) || !document.activeElement.closest('.mantine-ColorInput-wrapper')) return

      const swatches = portraitSwatchesRef.current
      if (!swatches.length) return

      e.preventDefault()

      const currentColor = localColorRef.current.toLowerCase()
      const currentIndex = swatches.findIndex((s) => s.toLowerCase() === currentColor)

      const nextIndex = e.key === 'ArrowRight'
        ? (currentIndex === -1 ? 0 : (currentIndex + 1) % swatches.length)
        : (currentIndex === -1 ? 0 : (currentIndex - 1 + swatches.length) % swatches.length)

      const newColor = swatches[nextIndex]
      setLocalColor(newColor)
      editShowcasePreferences(characterIdRef.current, { color: newColor, colorMode: ShowcaseColorMode.CUSTOM })
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  function onColorDrag(newColor: string) {
    const pipelineConfig = buildCardBgPipelineConfig(getShowcasePreset(showcasePreset))
    const theme = resolveShowcaseTheme(newColor, showcaseDarkMode, pipelineConfig)
    const el = document.getElementById(id)
    if (el) {
      el.style.setProperty('--showcase-card-bg-bridge-high', theme.cardBackgroundColor)
      el.style.setProperty('--showcase-card-edge-medium', theme.cardBorderColor)
      el.style.setProperty('--showcase-seed-color', newColor)
    }
  }

  function onColorChangeEnd(newColor: string) {
    if (newColor === DEFAULT_SHOWCASE_COLOR) return
    editShowcasePreferences(characterId, { color: newColor, colorMode: ShowcaseColorMode.CUSTOM })
  }

  function onColorModeChange(newColorMode: ShowcaseColorMode) {
    editShowcasePreferences(characterId, { colorMode: newColorMode })
  }

  function onBrightnessModeChange(darkMode: boolean) {
    useGlobalStore.getState().setSavedSessionKey(SavedSessionKeys.showcaseDarkMode, darkMode)
    SaveState.delayedSave()
  }

  function onPresetChange(preset: ShowcasePreset) {
    useGlobalStore.getState().setSavedSessionKey(SavedSessionKeys.showcasePreset, preset)
    SaveState.delayedSave()
  }

  function onShowUIDChange(showUID: boolean) {
    useGlobalStore.getState().setSavedSessionKey(SavedSessionKeys.showcaseUID, showUID)
    SaveState.delayedSave()
  }

  function onShowL2DChange(showL2D: boolean) {
    useGlobalStore.getState().setSavedSessionKey(SavedSessionKeys.showcaseL2D, showL2D)
    SaveState.delayedSave()
  }

  return (
    <Flex direction='column' gap={6}>
      <HeaderText className={classes.headerCenteredMb}>{tCustomization(($) => $.CardColor)}</HeaderText>
      <ColorInput
        aria-label={tCustomization(($) => $.CardColor)}
        swatches={portraitSwatches}
        value={localColor}
        onChange={onColorDrag}
        onChangeEnd={onColorChangeEnd}
        format='hex'
        styles={{
          input: { textTransform: 'uppercase', fontFamily: 'monospace' },
          colorPreview: { '--cs-radius': '4px' } as React.CSSProperties,
        }}
      />

      <HeaderText className={classes.headerCenteredMb}>{tCustomization(($) => $.CardStyle)}</HeaderText>
      <SegmentedControl
        aria-label={tCustomization(($) => $.CardStyle)}
        data={[
          { value: ShowcasePreset.SHINE, label: <IconPalette size={18} /> },
          { value: ShowcasePreset.NATURAL, label: <IconCircleHalf2 size={18} /> },
        ]}
        fullWidth
        value={showcasePreset}
        onChange={(value) => onPresetChange(value as ShowcasePreset)}
      />

      <HeaderText className={classes.headerCenteredMb}>{tCustomization(($) => $.CardBrightness)}</HeaderText>
      <SegmentedControl
        aria-label={tCustomization(($) => $.CardBrightness)}
        data={[
          { value: 'false', label: <IconSun size={18} /> },
          { value: 'true', label: <IconMoon size={18} /> },
        ]}
        fullWidth
        value={String(showcaseDarkMode)}
        onChange={(value) => onBrightnessModeChange(value === 'true')}
      />

      <HeaderText className={classes.headerCenteredMb}>{tCustomization(($) => $.ColorMode)}</HeaderText>
      <SegmentedControl
        aria-label={tCustomization(($) => $.ColorMode)}
        orientation='vertical'
        fullWidth
        data={[
          { value: ShowcaseColorMode.AUTO, label: tCustomization(($) => $.Modes.Auto) },
          { value: ShowcaseColorMode.CUSTOM, label: tCustomization(($) => $.Modes.Custom) },
          { value: ShowcaseColorMode.STANDARD, label: tCustomization(($) => $.Modes.Standard) },
        ]}
        value={effectiveColorMode}
        onChange={(value) => onColorModeChange(value as ShowcaseColorMode)}
      />

      {source === ShowcaseSource.SHOWCASE_TAB && (
        <>
          <HeaderText className={classes.headerCenteredMb} style={{ marginBottom: 1 }}>
            {tCustomization(($) => $.ShowUID) /* Show UID */}
          </HeaderText>
          <SegmentedControl
            data={[
              { value: 'true', label: <IconCheck size={14} /> },
              { value: 'false', label: <IconX size={14} /> },
            ]}
            fullWidth
            value={String(showcaseUID)}
            onChange={(value) => onShowUIDChange(value === 'true')}
          />
        </>
      )}

      <HeaderText className={classes.headerCenteredMb} style={{ marginBottom: 1 }}>
        {tCustomization(($) => $.ShowL2D) /* Animations */}
      </HeaderText>
      <SegmentedControl
        data={[
          { value: 'true', label: <IconCheck size={14} /> },
          { value: 'false', label: <IconX size={14} /> },
        ]}
        fullWidth
        disabled={disableSpine}
        value={String(showcaseL2D)}
        onChange={(value) => onShowL2DChange(value === 'true')}
      />
    </Flex>
  )
})

// =============================================================================

function SpdBenchmarkCombobox(props: {
  spdBenchmark: number | undefined,
  onSpdBenchmarkChange: (n: number | undefined) => void,
  scoringType: ScoringType,
}) {
  const { t } = useTranslation('optimizerTab', { keyPrefix: 'Presets' })
  const { t: tCharacterTab } = useTranslation('charactersTab', { keyPrefix: 'CharacterPreview.ScoringSidebar.BenchmarkSpd' })

  const configType = configTypeForScoringType(props.scoringType) ?? ScoringConfigType.DPS
  const spdFilter = useSimPreview(configType)?.originalSpd

  const options = useMemo(() =>
    buildSpdPresetOptions(t, {
      skipNoMinimum: true,
      disableAbove: spdFilter,
      extraGroups: [{
        group: tCharacterTab(($) => $.BenchmarkOptionsLabel),
        items: [
          { label: tCharacterTab(($) => $.CurrentSpdLabel), value: '-1' },
          { label: tCharacterTab(($) => $.BaseSpdLabel), value: '0' },
        ],
      }],
    }), [t, tCharacterTab, spdFilter])

  return (
    <ComboboxNumberInput
      value={sanitizePositiveNumberElseUndefined(props.spdBenchmark)}
      onChange={props.onSpdBenchmarkChange}
      options={options}
      min={0}
    />
  )
}

function sanitizePositiveNumberElseUndefined(n?: number) {
  return n == undefined || n < 0 ? undefined : n
}

const cardStyle = {
  backgroundColor: 'var(--layer-1)',
  boxShadow: 'var(--shadow-card)',
  borderRadius: 'var(--radius-md)',
  padding: defaultPadding,
}

function getActiveCharacterName() {
  const t = i18next.getFixedT(null, 'gameData', 'Characters')
  let charId: CharacterId | null | undefined
  switch (useGlobalStore.getState().activeKey) {
    case AppPages.CHARACTERS:
      charId = useCharacterTabStore.getState().focusCharacter
      break
    case AppPages.SHOWCASE:
      charId = getSelectedCharacter()?.id
      break
    default:
      return
  }
  if (!charId) return
  return t(($) => $[charId].LongName)
}
