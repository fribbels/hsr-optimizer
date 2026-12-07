import { CharacterStatSummary } from 'lib/characterPreview/card/CharacterStatSummary'
import { ShowcaseCharacterHeader } from 'lib/characterPreview/card/ShowcaseCharacterHeader'
import {
  ShowcaseLightConeSmall,
} from 'lib/characterPreview/card/ShowcaseLightCone'
import { ShowcasePortrait } from 'lib/characterPreview/card/ShowcasePortrait'
import { ShowcaseRelicsPanel } from 'lib/characterPreview/card/ShowcaseRelicsPanel'
import styles from 'lib/characterPreview/CharacterPreview.module.css'
import {
  showcaseShadow,
  showcaseShadowInsetAddition,
  ShowcaseSource,
  showcaseTransition,
} from 'lib/characterPreview/CharacterPreviewComponents'
import {
  showcaseOnEditPortraitOk,
} from 'lib/characterPreview/characterPreviewController'
import { useInjectedScoringInput } from 'lib/characterPreview/CharacterPreviewScoringContext'
import type { SimulationMetadataOverrides } from 'lib/characterPreview/characterPreviewTypes'
import { extractPaletteInWorker } from 'lib/characterPreview/color/colorExtractionService'
import { DEFAULT_CONFIG } from 'lib/characterPreview/color/colorPipelineConfig'
import type { ColorPipelineConfig } from 'lib/characterPreview/color/colorPipelineConfig'
import {
  modifyCustomColor,
  organizeColors,
  pickBestSeed,
  withAlpha,
} from 'lib/characterPreview/color/colorUtils'
import {
  buildCardBgPipelineConfig,
  resolveShowcaseColor,
  resolveShowcaseTheme,
} from 'lib/characterPreview/color/showcaseColorService'
import {
  ShowcaseCardActions,
  ShowcaseCustomizationSidebar,
} from 'lib/characterPreview/customization/ShowcaseCustomizationSidebar'
import { getCustomPortraitObjectPosition } from 'lib/characterPreview/customPortraitUtils'
import { useDebugPanelConfig } from 'lib/characterPreview/debugPanelConfig'
import { DebugSliderPanel } from 'lib/characterPreview/DebugSliderPanel'
import {
  CARD_BG_ALPHA_DEFAULT,
  type DebugVisualConfig,
  getShowcasePreset,
  INSET_BLUR,
  INSET_OPACITY,
  PORTRAIT_BLUR,
  PORTRAIT_BRIGHTNESS,
  PORTRAIT_CONTRAST,
  PORTRAIT_SATURATE,
  SHADOW_BLUR,
  SHADOW_OPACITY,
  SHADOW_X,
  SHADOW_Y,
  TEXT_SHADOW_DEFAULT,
  useDebugVisualConfigStore,
} from 'lib/characterPreview/debugVisualConfigStore'
import { ShowcaseBuildAnalysis } from 'lib/characterPreview/scoring/ShowcaseBuildAnalysis'
import { resolveRequestedShowcaseScoringType } from 'lib/characterPreview/scoring/showcaseScoringOrder'
import { ShowcaseSetBonuses } from 'lib/characterPreview/scoring/ShowcaseSetBonuses'
import {
  ShowcaseCombatScoreDetailsFooter,
  ShowcaseScoreHeader,
  ShowcaseSimScorePanel,
} from 'lib/characterPreview/scoring/ShowcaseSimScore'
import { ShowcaseSubstatRolls } from 'lib/characterPreview/scoring/ShowcaseSubstatRolls'
import { resolveShowcaseLayout } from 'lib/characterPreview/showcaseDerivedData'
import {
  SimScoringContextProvider,
} from 'lib/characterPreview/SimScoringContext'
import { useCharacterPreviewState } from 'lib/characterPreview/useCharacterPreviewState'
import { useSimPreview } from 'lib/characterPreview/useSimScoringHooks'
import { type BasicStatsObject } from 'lib/conditionals/conditionalConstants'
import type { StatsValues } from 'lib/constants/constants'
import {
  cardBorderRadius,
  cardTotalW,
  defaultGap,
  middleColumnWidth,
  parentH,
} from 'lib/constants/constantsUi'
import { CharacterAnnouncement } from 'lib/interactions/CharacterAnnouncement'
import type { RelicScoringResult } from 'lib/relics/scoring/types'
import { Assets } from 'lib/rendering/assets'
import {
  CONFIG_FIELD_MAP,
  isSimScoreMode,
  SCORING_CONFIG_REGISTRY,
  ScoringType,
} from 'lib/scoring/scoringConfig'
import { injectBenchmarkDebuggers } from 'lib/simulations/tests/simDebuggers'
import { useGlobalStore } from 'lib/stores/app/appStore'
import { useCharacterStore } from 'lib/stores/character/characterStore'
import type { ShowcaseTabCharacter } from 'lib/tabs/tabShowcase/showcaseTabTypes'
import { useShowcaseTabStore } from 'lib/tabs/tabShowcase/useShowcaseTabStore'
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  type Character,
  type CharacterId,
  type SavedBuild,
} from 'types/character'
import type {
  CustomImageConfig,
  CustomImagePayload,
} from 'types/customImage'
import {
  ScoringConfigType,
  type ShowcaseDisplayDimensionsOverride,
  type ShowcaseTemporaryOptions,
} from 'types/metadata'

const EMPTY_SWATCHES: string[] = []
const EMPTY_OPTIONS: ShowcaseTemporaryOptions = {}
const EMPTY_SCORED: RelicScoringResult[] = []

function getPreviewMinHeight(source: ShowcaseSource, forceDebug: boolean | undefined) {
  if (forceDebug) return 'auto'
  if (source === ShowcaseSource.BUILDS_MODAL) return 900
  if (source === ShowcaseSource.LEADERBOARD || source === ShowcaseSource.TEAM) return undefined
  return 2000
}

interface CharacterPreviewProps {
  id: string
  character: Character | ShowcaseTabCharacter | null
  source: ShowcaseSource
  cardScrollRef?: React.Ref<HTMLDivElement>
  cardScale?: number
  zoomControl?: React.ReactNode
  compact?: boolean
  forceDebug?: boolean
  debugVisualConfig?: DebugVisualConfig
  editorOverrides?: ShowcaseDisplayDimensionsOverride
  setOriginalCharacterModalOpen?: (open: boolean) => void
  setOriginalCharacterModalInitialCharacter?: (character: Character) => void
  savedBuildOverride?: SavedBuild | null
  simulationMetadataOverrides?: SimulationMetadataOverrides
}

globalThis.CARD_DEBUG = false

function buildPortraitFilter(blur: number, brightness: number, saturate: number, contrast: number) {
  return `blur(${blur}px) brightness(${brightness.toFixed(2)}) saturate(${saturate.toFixed(2)}) contrast(${contrast.toFixed(2)})`
}

function buildShadow(x: number, y: number, blur: number, opacity: number) {
  return `rgba(0, 0, 0, ${opacity.toFixed(2)}) ${x}px ${y}px ${blur}px`
}

function buildInsetShadow(blur: number, opacity: number) {
  return `, inset rgba(255, 255, 255, ${opacity.toFixed(2)}) 0px 0px ${blur}px`
}

/**
 * Blurred portrait background fill behind the card.
 *
 * Uses an <img> element instead of CSS background-image because:
 * 1. iOS Safari has bugs rendering CSS backgrounds in SVG foreignObject (used by snapdom)
 * 2. The filter is on the img directly because Safari sometimes fails to paint
 *    filtered imgs when the filter is on a parent element
 * 3. translateZ(0) forces a GPU layer to prevent mobile browsers from culling
 *    the element when the user zooms in and the element is partially off-screen
 */
function ShowcaseBackgroundBlur({
  portraitUrl,
  defaultPortraitUrl,
  portraitToUse,
  displayDimensions,
  portraitFilter,
  blendMode,
}: {
  portraitUrl: string,
  defaultPortraitUrl: string,
  portraitToUse: CustomImageConfig | undefined,
  displayDimensions: { charCenter: { x: number, y: number, z: number }, backgroundCenterOffset: { x: number, y: number, z: number } },
  portraitFilter: string,
  blendMode: 'screen' | 'normal',
}) {
  let imgStyle: React.CSSProperties
  if (portraitToUse) {
    imgStyle = {
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      objectPosition: getCustomPortraitObjectPosition(portraitToUse),
    }
  } else {
    // Default portrait: pixel width + computed top/left (height:auto preserves aspect)
    const bgZoom = Math.max(0.1, displayDimensions.charCenter.z * 1.75 + displayDimensions.backgroundCenterOffset.z)
    const bgScale = bgZoom / 2 * cardTotalW / 1024
    const offsetX = displayDimensions.backgroundCenterOffset.x
    const offsetY = displayDimensions.backgroundCenterOffset.y
    const imgW = cardTotalW * bgZoom
    const imgLeft = -displayDimensions.charCenter.x * bgScale + cardTotalW / 2 + offsetX
    const imgTop = -displayDimensions.charCenter.y * bgScale + parentH / 2 + offsetY
    imgStyle = {
      position: 'absolute',
      width: `${imgW}px`,
      height: 'auto',
      left: `${imgLeft}px`,
      top: `${imgTop}px`,
    }
  }

  // Safari renders an <img> inside a parent with CSS `filter` unreliably
  // (the img sometimes doesn't paint at all). Moving filter onto the img
  // itself avoids that bug. Blend mode stays on the wrapper so it composites
  // against the parent card background the same way the old CSS-bg did.
  return (
    <div
      data-portrait-bg
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 0,
        overflow: 'hidden',
        mixBlendMode: blendMode,
      }}
    >
      <img
        src={portraitUrl}
        data-fallback-src={portraitToUse ? defaultPortraitUrl : undefined}
        style={{
          ...imgStyle,
          display: 'block',
          filter: portraitFilter,
          WebkitFilter: portraitFilter,
          pointerEvents: 'none',
          transform: 'translateZ(0)', // Force GPU layer - prevents mobile culling when zoomed
        }}
        alt=''
        draggable={false}
      />
    </div>
  )
}

/** Resolve debug visual config with defaults - single source of truth for fallback values */
function resolveDebugVisualConfig(
  config: DebugVisualConfig | undefined,
  presetFallback?: DebugVisualConfig,
) {
  return {
    portraitBlur: config?.portraitBlur ?? presetFallback?.portraitBlur ?? PORTRAIT_BLUR,
    portraitBrightness: config?.portraitBrightness ?? presetFallback?.portraitBrightness ?? PORTRAIT_BRIGHTNESS,
    portraitSaturate: config?.portraitSaturate ?? presetFallback?.portraitSaturate ?? PORTRAIT_SATURATE,
    portraitContrast: config?.portraitContrast ?? presetFallback?.portraitContrast ?? PORTRAIT_CONTRAST,
    cardBgAlpha: config?.cardBgAlpha ?? presetFallback?.cardBgAlpha ?? CARD_BG_ALPHA_DEFAULT,
    debugMaxC: config?.debugMaxC ?? presetFallback?.debugMaxC ?? DEFAULT_CONFIG.cardBg.maxC,
    debugMinC: config?.debugMinC ?? presetFallback?.debugMinC ?? DEFAULT_CONFIG.cardBg.minC,
    debugChromaScale: config?.debugChromaScale ?? presetFallback?.debugChromaScale ?? DEFAULT_CONFIG.cardBg.chromaScale,
    debugTargetL: config?.debugTargetL ?? presetFallback?.debugTargetL ?? DEFAULT_CONFIG.cardBg.targetL,
    debugMinL: config?.debugMinL ?? presetFallback?.debugMinL ?? DEFAULT_CONFIG.cardBg.minL,
    debugMaxL: config?.debugMaxL ?? presetFallback?.debugMaxL ?? DEFAULT_CONFIG.cardBg.maxL,
    blendMode: config?.blendMode ?? presetFallback?.blendMode ?? 'normal' as const,
    shadowX: config?.shadowX ?? presetFallback?.shadowX ?? SHADOW_X,
    shadowY: config?.shadowY ?? presetFallback?.shadowY ?? SHADOW_Y,
    shadowBlur: config?.shadowBlur ?? presetFallback?.shadowBlur ?? SHADOW_BLUR,
    shadowOpacity: config?.shadowOpacity ?? presetFallback?.shadowOpacity ?? SHADOW_OPACITY,
    insetBlur: config?.insetBlur ?? presetFallback?.insetBlur ?? INSET_BLUR,
    insetOpacity: config?.insetOpacity ?? presetFallback?.insetOpacity ?? INSET_OPACITY,
    textShadow: config?.textShadow ?? presetFallback?.textShadow ?? TEXT_SHADOW_DEFAULT,
  }
}

export function CharacterPreview({
  character,
  forceDebug,
  debugVisualConfig,
  editorOverrides,
  ...rest
}: CharacterPreviewProps) {
  if (!character) {
    return (
      <div
        style={{
          height: parentH,
          width: cardTotalW,
          maxWidth: rest.cardScrollRef ? '100%' : undefined,
          borderRadius: cardBorderRadius,
          border: '1px solid rgba(255, 255, 255, 0.1)',
        }}
      />
    )
  }

  // Development debug mode: subscribe to store and show panel
  // Only when CARD_DEBUG is on AND no external config is provided AND not in forceDebug mode
  if (globalThis.CARD_DEBUG && !debugVisualConfig && !forceDebug) {
    return <CharacterPreviewWithDebug character={character} forceDebug={forceDebug} {...rest} />
  }

  return (
    <CharacterPreviewInner character={character} forceDebug={forceDebug} debugVisualConfig={debugVisualConfig} editorOverrides={editorOverrides} {...rest} />
  )
}

/** Wrapper that subscribes to debug store and renders panel - only used when CARD_DEBUG */
function CharacterPreviewWithDebug(props: Omit<CharacterPreviewProps, 'debugVisualConfig'> & { character: Character | ShowcaseTabCharacter }) {
  const debugConfig = useDebugVisualConfigStore()
  const { savedPresetGroups, pillGroups, groups } = useDebugPanelConfig()

  return (
    <>
      <DebugSliderPanel
        savedPresetGroups={savedPresetGroups}
        pillGroups={pillGroups}
        groups={groups}
      />
      <CharacterPreviewInner {...props} debugVisualConfig={debugConfig} />
    </>
  )
}

type CharacterPreviewInnerProps = Omit<CharacterPreviewProps, 'character'> & { character: Character | ShowcaseTabCharacter }

const CharacterPreviewInner = memo(function CharacterPreviewInner({
  source,
  cardScrollRef,
  cardScale = 1,
  zoomControl,
  compact = false,
  character: rawCharacter,
  setOriginalCharacterModalOpen,
  setOriginalCharacterModalInitialCharacter,
  savedBuildOverride,
  id,
  forceDebug,
  debugVisualConfig,
  editorOverrides,
  simulationMetadataOverrides,
}: CharacterPreviewInnerProps) {
  const injectedScoring = useInjectedScoringInput()
  // Safe narrowing: ShowcaseTabCharacter is structurally compatible with Character for all
  // downstream usage. The source-aware branching in useCharacterPreviewState and getPreviewRelics
  // handles the equipped field difference (Relic objects vs string IDs).
  const character = useMemo(() => {
    return !savedBuildOverride
      ? rawCharacter as Character
      : {
        ...rawCharacter,
        form: {
          ...rawCharacter.form,
          characterEidolon: savedBuildOverride.characterEidolon,
          characterEx: savedBuildOverride.characterEx,
          lightCone: savedBuildOverride.lightCone,
          lightConeSuperimposition: savedBuildOverride.lightConeSuperimposition,
        },
      } as Character
  }, [rawCharacter, savedBuildOverride])

  // Debug visual config with defaults — preset-aware (Satin/Gloss)
  const { t } = useTranslation('gameData')
  const showcasePreset = useGlobalStore((s) => s.savedSession.showcasePreset)
  const presetFallback = getShowcasePreset(showcasePreset)
  const visual = resolveDebugVisualConfig(debugVisualConfig, presetFallback)

  const colorPipelineConfig = useMemo<ColorPipelineConfig>(
    () => buildCardBgPipelineConfig(visual),
    [visual.debugMaxC, visual.debugMinC, visual.debugChromaScale, visual.debugTargetL, visual.debugMinL, visual.debugMaxL],
  )

  const state = useCharacterPreviewState(source, rawCharacter, savedBuildOverride)

  // Portrait filter with dark mode brightness offset
  const effectiveBrightness = visual.portraitBrightness + (state.darkMode ? DEFAULT_CONFIG.darkMode.brightnessOffset : 0)
  const portraitFilter = buildPortraitFilter(visual.portraitBlur, effectiveBrightness, visual.portraitSaturate, visual.portraitContrast)

  const { displayRelics, relics } = state.previewRelics

  // Layout: forceDebug disables L2D, forces SUBSTAT_SCORE, hides analysis footer
  const buildScoringType = savedBuildOverride?.scoringConfigType != null
    ? SCORING_CONFIG_REGISTRY[savedBuildOverride.scoringConfigType].scoringType
    : undefined
  const injectedScoringType = injectedScoring
    ? SCORING_CONFIG_REGISTRY[injectedScoring.configType].scoringType
    : undefined
  const requestedScoringType = resolveRequestedShowcaseScoringType({
    forceDebug,
    injectedScoringType,
    buildScoringType,
    storedScoringType: state.storedScoringType,
  })
  // Cache-buster: state.scoringMetadata invalidates when scoring overrides change (SPD weight, buff priority)
  const _scoringMetadataCacheBuster = state.scoringMetadata
  // Cache-buster: portrait edits on the showcase tab wouldn't re-run the layout memo otherwise
  const _storePortrait = useCharacterStore((s) => s.charactersById[character.id]?.portrait)
  const layout = useMemo(
    () => {
      void _scoringMetadataCacheBuster // explicit cache invalidation dependency
      void _storePortrait
      const baseLayout = resolveShowcaseLayout({
        character,
        teamSelections: state.teamSelections,
        storedScoringType: requestedScoringType,
        savedBuildOverride,
        t,
        simulationMetadataOverrides,
        simulationMetadataOverride: injectedScoring?.simulationMetadataOverride,
        overrideConfigType: injectedScoring?.configType,
      })
      if (source === ShowcaseSource.LEADERBOARD) {
        baseLayout.portraitToUse = undefined
        baseLayout.portraitUrl = baseLayout.defaultPortraitUrl
      }
      if (forceDebug) {
        return { ...baseLayout, displayDimensions: { ...baseLayout.displayDimensions, disableSpine: true } }
      }
      return baseLayout
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      character,
      state.teamSelections,
      requestedScoringType,
      savedBuildOverride,
      _scoringMetadataCacheBuster,
      _storePortrait,
      t,
      forceDebug,
      injectedScoring,
      simulationMetadataOverrides,
    ],
  )

  // ===== Color + Theme (color-dependent, cheap) =====
  const portraitImageUrl = character.portrait?.imageUrl
  const { effectiveColorMode, seedColor } = useMemo(
    () =>
      resolveShowcaseColor(
        character.id,
        state.globalColorMode,
        state.showcasePreferences,
        state.portraitColor,
        !!portraitImageUrl,
      ),
    [character.id, state.globalColorMode, state.showcasePreferences, state.portraitColor, portraitImageUrl],
  )

  const derivedShowcaseTheme = useMemo(
    () => resolveShowcaseTheme(seedColor, state.darkMode, colorPipelineConfig),
    [seedColor, state.darkMode, colorPipelineConfig],
  )

  useEffect(() => {
    if (source === ShowcaseSource.LEADERBOARD) return
    const imgSrc = portraitImageUrl ?? Assets.getCharacterPortraitById(character.id)
    let aborted = false

    void (async () => {
      const palette = await extractPaletteInWorker(imgSrc)
      if (aborted || !palette) return
      const swatches = organizeColors(palette)
      const color = portraitImageUrl
        ? modifyCustomColor(pickBestSeed(palette))
        : undefined
      useShowcaseTabStore.getState().setPortraitPalette(character.id, color, swatches)
    })()

    return () => {
      aborted = true
    }
  }, [character.id, portraitImageUrl, source])

  // ===== Stable callback refs for child components =====
  const handleEditPortraitOk = useCallback(
    (payload: CustomImagePayload) => showcaseOnEditPortraitOk(character, payload, state.setCustomPortrait, state.setEditPortraitModalOpen),
    [character, state.setCustomPortrait, state.setEditPortraitModalOpen],
  )

  const openCharacterEditor = useCallback(() => {
    setOriginalCharacterModalInitialCharacter?.(character)
    setOriginalCharacterModalOpen?.(true)
  }, [character, setOriginalCharacterModalInitialCharacter, setOriginalCharacterModalOpen])

  const openPortraitEditor = useCallback(() => state.setEditPortraitModalOpen(true), [state.setEditPortraitModalOpen])

  // --- Scoring (useSyncExternalStore for cache reads, effect for cache misses) ---
  const tempOptions = state.showcaseTemporaryOptions ?? EMPTY_OPTIONS

  // ===== Early return after all hooks =====
  if (!state.previewRelics || !state.finalStats) {
    return null
  }

  const {
    showcaseMetadata,
    scoringType,
    showcaseScoringOrder,
    portraitUrl,
    portraitToUse,
    displayDimensions: baseDisplayDimensions,
    artistName,
  } = layout

  // Apply editor overrides for live preview editing
  const displayDimensions = editorOverrides
    ? {
      ...baseDisplayDimensions,
      charCenter: editorOverrides.charCenter ?? baseDisplayDimensions.charCenter,
      backgroundCenterOffset: editorOverrides.backgroundCenterOffset ?? baseDisplayDimensions.backgroundCenterOffset,
    }
    : baseDisplayDimensions

  const scoredRelics = relics ?? EMPTY_SCORED

  return (
    <SimScoringContextProvider
      character={character}
      configMetadata={layout.configMetadata}
      showcaseTemporaryOptions={tempOptions}
      singleRelicByPart={displayRelics}
      injectedScoring={injectedScoring}
    >
      <div
        className={compact ? styles.responsivePreview : styles.preview}
        style={{
          '--preview-width': `${cardTotalW}px`,
          '--card-display-width': `${cardTotalW * cardScale}px`,
          '--card-display-height': `${parentH * cardScale}px`,
          '--card-display-scale': cardScale,
          'gap': source === ShowcaseSource.LEADERBOARD ? 16 : undefined,
          'minHeight': compact ? undefined : getPreviewMinHeight(source, forceDebug),
        } as React.CSSProperties}
      >
        {
          /*
        Will only render (<></>) if source == ShowcaseSource.BUILDS_MODAL
        It still needs to be mounted in order to provide colour to the build modals opened from the optimizer tab.
        Hidden in forceDebug mode.
      */
        }
        {compact && source === ShowcaseSource.SHOWCASE_TAB && !forceDebug && (
          <ShowcaseCardActions
            id={id}
            compact
            zoomControl={zoomControl}
            onEditCharacter={openCharacterEditor}
            onEditPortrait={openPortraitEditor}
          />
        )}
        {!forceDebug && (
          <ShowcaseCustomizationSidebar
            source={source}
            compact={compact}
            id={id}
            characterId={character.id}
            scoringType={scoringType}
            seedColor={seedColor}
            effectiveColorMode={effectiveColorMode}
            portraitSwatches={state.portraitSwatches ?? EMPTY_SWATCHES}
            onEditCharacter={!compact && source === ShowcaseSource.SHOWCASE_TAB ? openCharacterEditor : undefined}
            onEditPortrait={!compact && source === ShowcaseSource.SHOWCASE_TAB ? openPortraitEditor : undefined}
          />
        )}

        {
          /* Showcase full card — CSS custom properties for card theme allow imperative
          color updates during drag without React re-renders */
        }
        <div className={styles.cardViewport} ref={cardScrollRef}>
          <div className={styles.cardFrame}>
            <div className={styles.cardSurface}>
              <div
                id={id}
                className='characterPreview'
                style={{
                  '--showcase-card-bg-bridge-high': derivedShowcaseTheme.cardBackgroundColor,
                  '--showcase-card-edge-medium': derivedShowcaseTheme.cardBorderColor,
                  '--showcase-seed-color': seedColor,
                  '--showcase-shadow': buildShadow(visual.shadowX, visual.shadowY, visual.shadowBlur, visual.shadowOpacity),
                  '--showcase-shadow-inset': buildInsetShadow(visual.insetBlur, visual.insetOpacity),
                  'fontFamily': 'var(--font-showcase)',
                  'color': 'rgba(240, 240, 240, 1)',
                  'textShadow': visual.textShadow,
                  'position': 'relative',
                  'display': 'flex',
                  'height': parentH,
                  'background': 'var(--layer-inset)',
                  'backgroundBlendMode': visual.blendMode,
                  'overflow': 'hidden',
                  'borderRadius': cardBorderRadius,
                  'transition': showcaseTransition,
                  'gap': defaultGap,
                } as React.CSSProperties}
              >
                <ShowcaseBackgroundBlur
                  portraitUrl={portraitUrl}
                  defaultPortraitUrl={layout.defaultPortraitUrl}
                  portraitToUse={portraitToUse}
                  displayDimensions={displayDimensions}
                  portraitFilter={portraitFilter}
                  blendMode={visual.blendMode}
                />
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 0,
                    pointerEvents: 'none',
                    background: 'var(--showcase-seed-color)',
                    mixBlendMode: 'soft-light',
                    opacity: visual.cardBgAlpha,
                  }}
                />

                {/* Portrait left panel */}
                <div className='character-build-portrait' style={{ display: 'flex', flexDirection: 'column', gap: 8, zIndex: 1 }}>
                  <ShowcasePortrait
                    source={source}
                    character={character}
                    displayDimensions={displayDimensions}
                    customPortrait={portraitToUse}
                    editPortraitModalOpen={state.editPortraitModalOpen}
                    setEditPortraitModalOpen={state.setEditPortraitModalOpen}
                    onEditPortraitOk={handleEditPortraitOk}
                    artistName={artistName}
                    onEditCharacter={openCharacterEditor}
                  />

                  <ShowcaseLightConeSmall
                    character={character}
                    showcaseMetadata={showcaseMetadata}
                    displayDimensions={displayDimensions}
                    source={source}
                    setOriginalCharacterModalInitialCharacter={setOriginalCharacterModalInitialCharacter}
                    setOriginalCharacterModalOpen={setOriginalCharacterModalOpen}
                  />
                </div>

                {/* Character details middle panel */}
                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      width: middleColumnWidth,
                      height: '100%',
                      borderRadius: cardBorderRadius,
                      zIndex: 10,
                      transition: showcaseTransition,
                      flex: 1,
                      paddingRight: 2,
                      paddingLeft: 2,
                      paddingBottom: 3,
                      boxShadow: showcaseShadow + showcaseShadowInsetAddition,
                      backgroundColor: 'var(--showcase-card-bg-bridge-high)',
                      border: '1px solid var(--showcase-card-edge-medium)',
                      backgroundClip: 'padding-box',
                      boxSizing: 'border-box',
                    }}
                  >
                    <ShowcaseCharacterHeader
                      showcaseMetadata={showcaseMetadata}
                    />

                    <WrappedCharacterStatSummary
                      characterId={character.id}
                      finalStats={state.finalStats}
                      elementalDmgValue={showcaseMetadata.elementalDmgType}
                      scoringType={scoringType}
                      hasScoring={layout.activeConfigType != null}
                      configType={layout.activeConfigType}
                    />

                    {layout.activeConfigType && layout.activeSimulationMetadata && (
                      <>
                        <ShowcaseScoreHeader relics={displayRelics} tempOptions={tempOptions} configType={layout.activeConfigType} />

                        <ShowcaseSimScorePanel
                          compact={compact}
                          characterId={showcaseMetadata.characterId}
                          simulationMetadata={layout.activeSimulationMetadata}
                          teamSelection={layout.activeTeamSelection}
                          source={source}
                          configType={layout.activeConfigType}
                        />

                        <ShowcaseCombatScoreDetailsFooter configType={layout.activeConfigType} />
                      </>
                    )}

                    {(scoringType === ScoringType.SUBSTAT_SCORE || scoringType === ScoringType.NONE) && (
                      <>
                        <ShowcaseSetBonuses displayRelics={displayRelics} />
                        <ShowcaseSubstatRolls displayRelics={displayRelics} characterId={showcaseMetadata.characterId} seedColor={seedColor} />
                      </>
                    )}
                  </div>
                </div>

                {/* Relics right panel */}
                <ShowcaseRelicsPanel
                  setSelectedRelic={state.setSelectedRelic}
                  setEditModalOpen={state.setEditModalOpen}
                  setAddModalOpen={state.setAddModalOpen}
                  displayRelics={displayRelics}
                  source={source}
                  scoringType={scoringType}
                  characterId={showcaseMetadata.characterId}
                  scoredRelics={scoredRelics}
                />
              </div>
            </div>
          </div>
        </div>

        {source !== ShowcaseSource.TEAM && (
          <CharacterAnnouncement
            characterId={showcaseMetadata.characterId}
            teammateCharacterIds={layout.activeSimulationMetadata?.teammates.map((t) => t.characterId)}
            mt={10}
          />
        )}

        {source !== ShowcaseSource.BUILDS_MODAL && source !== ShowcaseSource.TEAM && !forceDebug && (
          <ShowcaseBuildAnalysis
            compact={compact}
            showcaseMetadata={showcaseMetadata}
            scoringType={scoringType}
            showcaseScoringOrder={showcaseScoringOrder}
            displayRelics={displayRelics}
            source={source}
            activeConfigType={layout.activeConfigType}
          />
        )}
      </div>
    </SimScoringContextProvider>
  )
})

const WrappedCharacterStatSummary = memo(function({ characterId, finalStats, elementalDmgValue, scoringType, hasScoring, configType }: {
  characterId: CharacterId,
  finalStats: BasicStatsObject,
  elementalDmgValue: StatsValues,
  scoringType: ScoringType,
  hasScoring: boolean,
  configType: ScoringConfigType | undefined,
}) {
  const activeConfigType = configType ?? ScoringConfigType.DPS
  const preview = useSimPreview(activeConfigType)
  const simScore = preview?.originalSimResult.simScore ?? 0
  const buffStat = preview?.characterMetadata.scoringMetadata[CONFIG_FIELD_MAP[activeConfigType]]?.buffStat
  return (
    <CharacterStatSummary
      characterId={characterId}
      finalStats={finalStats}
      elementalDmgValue={elementalDmgValue}
      scoringType={scoringType}
      hasScoring={hasScoring}
      simScore={simScore}
      buffStat={buffStat}
      configType={activeConfigType}
    />
  )
})

injectBenchmarkDebuggers()
