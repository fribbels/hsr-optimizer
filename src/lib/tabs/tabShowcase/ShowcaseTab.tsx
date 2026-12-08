import {
  ActionIcon,
  Button,
  Flex,
  Loader,
  Menu,
  Popover,
  TextInput,
} from '@mantine/core'
import {
  IconChevronDown,
  IconHelpCircle,
  IconSearch,
} from '@tabler/icons-react'
import { CharacterPreview } from 'lib/characterPreview/CharacterPreview'
import { ShowcaseSource } from 'lib/characterPreview/CharacterPreviewComponents'
import { DPSScoreDisclaimer } from 'lib/characterPreview/DPSScoreDisclaimer'
import {
  DOWNTIME_VERSION,
  SHOWCASE_DOWNTIME,
} from 'lib/constants/constants'
import {
  cardTotalW,
  defaultGap,
  middleColumnWidth,
  parentW,
} from 'lib/constants/constantsUi'
import { TabVisibilityContext } from 'lib/hooks/useTabVisibility'
import { Hint } from 'lib/interactions/hint'
import { useCharacterModalStore } from 'lib/overlays/modals/characterModalStore'
import { SaveState } from 'lib/state/saveState'
import { useGlobalStore } from 'lib/stores/app/appStore'
import {
  AppPages,
} from 'lib/tabs/navigation/constants'
import { navigateTo } from 'lib/tabs/navigation/utils'
import { submitForm } from 'lib/tabs/tabShowcase/showcaseApi'
import { ShowcasePortraitRow } from 'lib/tabs/tabShowcase/ShowcasePortraitRow'
import styles from 'lib/tabs/tabShowcase/ShowcaseTab.module.css'
import {
  handleCharacterModalOk,
  importShowcaseCharacters,
  initializeShowcaseOnMount,
  parseShowcaseUrlId,
  type Preset,
  syncShowcaseUrl,
} from 'lib/tabs/tabShowcase/showcaseTabController'
import { ShowcaseScreen } from 'lib/tabs/tabShowcase/showcaseTabTypes'
import { SimulationSidebar } from 'lib/tabs/tabShowcase/SimulationSidebar'
import {
  getSelectedCharacter,
  useShowcaseTabStore,
} from 'lib/tabs/tabShowcase/useShowcaseTabStore'
import { TooltipImage } from 'lib/ui/TooltipImage'
import {
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { Character } from 'types/character'
import { useShallow } from 'zustand/react/shallow'

const PRERENDER_HIDDEN: React.CSSProperties = {
  visibility: 'hidden',
  position: 'absolute',
  pointerEvents: 'none',
}

const SHOWCASE_PREVIEW_ID = 'relicScorerPreview'
const MOBILE_DETAIL_SCALE = 0.8
const DESKTOP_SHOWCASE_WIDTH = 1407

export function ShowcaseTab() {
  const screen = useShowcaseTabStore((s) => s.screen)
  const hasData = useShowcaseTabStore((s) => !!s.availableCharacters?.length)
  const tabRef = useRef<HTMLDivElement>(null)
  const [contentWidth, setContentWidth] = useState(0)
  const compact = contentWidth < DESKTOP_SHOWCASE_WIDTH

  useLayoutEffect(() => {
    const tab = tabRef.current
    if (!tab) return

    function measureWidth() {
      const width = tab?.clientWidth
      if (width) setContentWidth(width)
    }

    measureWidth()
    const observer = new ResizeObserver(measureWidth)
    observer.observe(tab)
    return () => observer.disconnect()
  }, [])

  const { isActiveRef, addActivationListener } = useContext(TabVisibilityContext)

  useEffect(() => {
    if (isActiveRef.current) initializeShowcaseOnMount()
    return addActivationListener(() => initializeShowcaseOnMount())
  }, [addActivationListener, isActiveRef])

  useEffect(() => addActivationListener(() => syncShowcaseUrl()), [addActivationListener])

  return (
    <Flex
      ref={tabRef}
      direction='column'
      align='center'
      className={`${styles.tab} ${compact ? styles.compact : ''}`}
      style={{ '--showcase-desktop-width': `${DESKTOP_SHOWCASE_WIDTH}px` } as React.CSSProperties}
    >
      {screen === ShowcaseScreen.Landing && <RedirectToHome />}
      {screen === ShowcaseScreen.Loading && <ShowcaseLoading />}

      {/* Mount ShowcaseLoaded when data exists or screen is Loaded (e.g. after fetch failure) */}
      {contentWidth > 0 && (hasData || screen === ShowcaseScreen.Loaded) && (
        <div className={styles.loadedWrapper} style={screen !== ShowcaseScreen.Loaded ? PRERENDER_HIDDEN : undefined}>
          <ShowcaseLoaded isLoaded={screen === ShowcaseScreen.Loaded} isNarrow={compact} />
        </div>
      )}
    </Flex>
  )
}

function RedirectToHome() {
  const { isActiveRef, addActivationListener } = useContext(TabVisibilityContext)

  useEffect(() => {
    const doRedirect = () => {
      // Don't redirect if there's a UID in the URL or a saved session —
      // initializeShowcaseOnMount will handle transitioning to Loading
      const urlId = parseShowcaseUrlId()
      const savedScorerId = useShowcaseTabStore.getState().savedSession.scorerId
      if (urlId || savedScorerId) return

      navigateTo(AppPages.HOME)
    }

    // Re-run on every tab activation, not just first mount — this component
    // stays mounted across tab switches (display:none), so dep-based re-fires
    // would miss subsequent sidebar navigations back to Showcase.
    if (isActiveRef.current) doRedirect()
    return addActivationListener(doRedirect)
  }, [addActivationListener, isActiveRef])
  return null
}

function ShowcaseLoading() {
  const scorerId = useShowcaseTabStore((s) => s.savedSession.scorerId)
  const { t } = useTranslation('relicScorerTab')

  return (
    <div className={styles.loadingContainer}>
      <Loader size='lg' />
      <div className={styles.loadingText}>
        {t(($) => $.Loading.FetchingShowcase, {
          scorerId: scorerId ?? '',
        })}
      </div>
      {SHOWCASE_DOWNTIME && (
        <h3 className={styles.downtimeWarning}>
          {t(($) => $.Header.DowntimeWarning, {
            game_version: DOWNTIME_VERSION,
          })}
        </h3>
      )}
    </div>
  )
}

function ShowcaseLoaded({ isLoaded, isNarrow }: { isLoaded: boolean, isNarrow: boolean }) {
  const selectedCharacter = useShowcaseTabStore((s) => s.availableCharacters?.[s.selectedIndex] ?? null)

  const { availableCharacters, selectedIndex, loading, sidebarOpen } = useShowcaseTabStore(
    useShallow((s) => ({
      availableCharacters: s.availableCharacters,
      selectedIndex: s.selectedIndex,
      loading: s.loading,
      sidebarOpen: s.savedSession.sidebarOpen,
    })),
  )
  const hasCharacters = !!availableCharacters?.length
  const hasSelectedCharacter = selectedCharacter != null

  const setScoringAlgorithmFocusCharacter = useGlobalStore((s) => s.setScoringAlgorithmFocusCharacter)

  const { t } = useTranslation('relicScorerTab')
  const { t: tCommon } = useTranslation('common')
  const uidHint = Hint.showcaseUid()
  const cardScrollRef = useRef<HTMLDivElement>(null)
  const [cardViewportWidth, setCardViewportWidth] = useState(0)
  const [fitCard, setFitCard] = useState(true)
  const fitScale = Math.min(1, cardViewportWidth / cardTotalW)
  const hasCardOverflow = fitScale < MOBILE_DETAIL_SCALE
  const cardScale = fitCard && fitScale > 0 ? fitScale : Math.max(fitScale, MOBILE_DETAIL_SCALE)

  // Controlled UID input, synced from store
  const scorerId = useShowcaseTabStore((s) => s.savedSession.scorerId)
  const [uid, setUid] = useState(scorerId ?? '')

  useLayoutEffect(() => {
    const viewport = cardScrollRef.current
    if (!isLoaded || !isNarrow || !hasSelectedCharacter || !viewport) return

    function measureWidth() {
      const width = viewport?.clientWidth
      if (width) setCardViewportWidth(width)
    }

    measureWidth()
    const observer = new ResizeObserver(measureWidth)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [hasSelectedCharacter, isLoaded, isNarrow])

  useLayoutEffect(() => {
    const viewport = cardScrollRef.current
    if (!isLoaded || !isNarrow || !viewport || !cardViewportWidth) return
    const statsCenter = parentW + defaultGap + middleColumnWidth / 2
    viewport.scrollLeft = fitCard ? 0 : statsCenter * cardScale - cardViewportWidth / 2
  }, [cardScale, cardViewportWidth, fitCard, hasSelectedCharacter, isLoaded, isNarrow, scorerId])

  useEffect(() => {
    if (scorerId != null) {
      setUid(scorerId)
    }
  }, [scorerId])

  // Sync scoring focus character
  useEffect(() => {
    setScoringAlgorithmFocusCharacter(selectedCharacter?.id)
  }, [selectedCharacter?.id, setScoringAlgorithmFocusCharacter])

  // Stable callbacks
  const setOriginalCharacterModalInitialCharacter = useCallback((character: Character | null) => {
    useCharacterModalStore.getState().openOverlay({
      initialForm: character?.form,
      onOk: handleCharacterModalOk,
      showSetSelection: true,
    })
  }, [])

  const setOriginalCharacterModalOpen = useCallback((open: boolean) => {
    if (!open) useCharacterModalStore.getState().closeOverlay()
  }, [])

  const onSelect = useCallback((index: number) => {
    startTransition(() => useShowcaseTabStore.getState().selectCharacter(index))
  }, [])

  const presetClicked = useCallback((preset: Preset) => {
    if (preset.custom) {
      useCharacterModalStore.getState().openOverlay({
        initialForm: getSelectedCharacter()?.form,
        onOk: handleCharacterModalOk,
        showSetSelection: true,
      })
      return
    }

    handleCharacterModalOk({
      characterId: preset.characterId,
      lightCone: preset.lightConeId,
      characterEidolon: preset.characterEidolon ?? 0,
      characterEx: 0,
      lightConeSuperimposition: preset.lightConeSuperimposition ?? 1,
    })
  }, [])

  const onSidebarToggle = useCallback(() => {
    const current = useShowcaseTabStore.getState().savedSession.sidebarOpen
    useShowcaseTabStore.getState().setSidebarOpen(!current)
    SaveState.delayedSave()
  }, [])

  const handleSubmit = () => {
    if (uid.trim()) {
      submitForm({ scorerId: uid.trim() })
    }
  }

  const importMenuItems = [
    {
      label: t(($) => $.ImportLabels.Relics),
      key: 'relics' as const,
    },
    {
      label: t(($) => $.ImportLabels.SingleCharacter),
      key: 'singleCharacter' as const,
    },
    {
      label: t(($) => $.ImportLabels.AllCharacters),
      key: 'multiCharacter' as const,
    },
  ]

  return (
    <Flex className={styles.outerWrapper} justify='space-around'>
      <Flex direction='column' align='center' gap={8} className={styles.loadedContainer}>
        {SHOWCASE_DOWNTIME && (
          <h3 className={styles.downtimeWarning}>
            {t(($) => $.Header.DowntimeWarning, {
              game_version: DOWNTIME_VERSION,
            })}
          </h3>
        )}
        {/* UID input row */}
        <Flex className={styles.formRow} justify='center' align='center' gap={10}>
          <TextInput
            className={styles.uidInput}
            inputMode='numeric'
            placeholder={t(($) => $.SubmissionBar.Placeholder)}
            value={uid}
            onChange={(e) => setUid(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSubmit()
            }}
          />
          <Button
            loading={loading}
            className={styles.submitButton}
            leftSection={<IconSearch size={16} />}
            onClick={handleSubmit}
          >
            {tCommon(($) => $.Submit)}
          </Button>
          {hasCharacters && (
            <Menu>
              <Menu.Target>
                <Button
                  rightSection={<IconChevronDown size={14} />}
                  variant='default'
                >
                  {t(($) => $.Buttons.Import)}
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                {importMenuItems.map((item, i) => (
                  <Menu.Item key={i} onClick={() => importShowcaseCharacters(item.key)}>
                    {item.label}
                  </Menu.Item>
                ))}
              </Menu.Dropdown>
            </Menu>
          )}
          {isNarrow
            ? (
              <Popover width={280} position='bottom-end'>
                <Popover.Target>
                  <ActionIcon variant='subtle' size={36} aria-label={uidHint.title}>
                    <IconHelpCircle size={20} />
                  </ActionIcon>
                </Popover.Target>
                <Popover.Dropdown className={styles.uidHelp}>{uidHint.content}</Popover.Dropdown>
              </Popover>
            )
            : <TooltipImage type={uidHint} />}
        </Flex>

        {/* DPS Score Disclaimer */}
        {hasCharacters && <DPSScoreDisclaimer collapsible={isNarrow} />}

        {/* Portrait row */}
        {hasCharacters && (
          <ShowcasePortraitRow
            characters={availableCharacters}
            selectedIndex={selectedIndex}
            onSelect={onSelect}
          />
        )}

        {/* Card area with simulation sidebar */}
        <div className={styles.cardArea}>
          {hasCharacters && (
            <SimulationSidebar
              open={sidebarOpen}
              isNarrow={isNarrow}
              onToggle={onSidebarToggle}
              onPresetClick={presetClicked}
            />
          )}
          <CharacterPreview
            character={selectedCharacter}
            source={ShowcaseSource.SHOWCASE_TAB}
            id={SHOWCASE_PREVIEW_ID}
            cardScrollRef={cardScrollRef}
            cardScale={cardScale}
            zoomControl={isNarrow && hasCardOverflow && (
              <Button
                size='xs'
                variant='default'
                aria-controls={SHOWCASE_PREVIEW_ID}
                onClick={() => setFitCard((value) => !value)}
              >
                {fitCard ? t(($) => $.MobileCard.Detail) : t(($) => $.MobileCard.Fit)}
              </Button>
            )}
            compact={isNarrow}
            setOriginalCharacterModalOpen={setOriginalCharacterModalOpen}
            setOriginalCharacterModalInitialCharacter={setOriginalCharacterModalInitialCharacter}
          />
        </div>
      </Flex>
    </Flex>
  )
}
