import { UnstyledButton } from '@mantine/core'
import { IconChevronLeft } from '@tabler/icons-react'
import { DefaultScoringProvider } from 'lib/hooks/useScoringMetadata'
import { TabVisibilityContext } from 'lib/hooks/useTabVisibility'
import {
  useWidthLayout,
  WidthLayout,
} from 'lib/hooks/useWidthLayout'
import { CharacterListPanel } from 'lib/tabs/tabLeaderboard/CharacterListPanel'
import { CollapsedCharacterStrip } from 'lib/tabs/tabLeaderboard/CollapsedCharacterStrip'
import { LeaderboardCharacterPreview } from 'lib/tabs/tabLeaderboard/LeaderboardCharacterPreview'
import { LeaderboardFilterControls } from 'lib/tabs/tabLeaderboard/LeaderboardFilterControls'
import { LeaderboardHeader } from 'lib/tabs/tabLeaderboard/LeaderboardHeader'
import classes from 'lib/tabs/tabLeaderboard/LeaderboardLayout.module.css'
import {
  expandCharacterList,
  initializeLeaderboardTab,
} from 'lib/tabs/tabLeaderboard/leaderboardTabController'
import { RankListPanel } from 'lib/tabs/tabLeaderboard/RankListPanel'
import { useLeaderboardTabStore } from 'lib/tabs/tabLeaderboard/useLeaderboardTabStore'
import { characterNameKey } from 'lib/utils/i18nUtils'
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react'
import { useTranslation } from 'react-i18next'

// Narrower than this, the rank list stacks above the build. The wrapper's data-stacked attribute carries the decision
// to every leaderboard CSS module.
const SIDE_BY_SIDE_MIN_WIDTH = 1001

export function LeaderboardTab() {
  const { isActiveRef, addActivationListener } = useContext(TabVisibilityContext)
  const initializationStartedRef = useRef(false)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const buildRef = useRef<HTMLDivElement>(null)
  const layout = useWidthLayout(wrapperRef, SIDE_BY_SIDE_MIN_WIDTH)
  const stacked = layout === WidthLayout.NARROW

  useEffect(() => {
    const initializeOnce = () => {
      if (initializationStartedRef.current) return

      initializationStartedRef.current = true
      void initializeLeaderboardTab()
    }

    if (isActiveRef.current) initializeOnce()
    return addActivationListener(initializeOnce)
  }, [addActivationListener, isActiveRef])

  const characterListExpanded = useLeaderboardTabStore((s) => s.characterListExpanded)
  const selectedCharacterId = useLeaderboardTabStore((s) => s.selectedCharacterId)
  const hasSelection = useLeaderboardTabStore((s) => s.selectedEntry !== null)
  const pendingBuildReveal = useLeaderboardTabStore((s) => s.pendingBuildReveal)
  const { t: tGame } = useTranslation('gameData')
  const { t } = useTranslation('leaderboardTab')

  const characterName = selectedCharacterId ? tGame(($) => $.Characters[selectedCharacterId][characterNameKey(selectedCharacterId)]) : ''

  // Side by side, the build is already beside the list. Stacked, an explicit open scrolls to it and moves focus there.
  useEffect(() => {
    if (!pendingBuildReveal || layout === WidthLayout.UNMEASURED) return
    useLeaderboardTabStore.setState({ pendingBuildReveal: false })

    const build = buildRef.current
    if (!stacked || !build) return
    build.scrollIntoView({ block: 'start' })
    build.focus({ preventScroll: true })
  }, [pendingBuildReveal, layout, stacked])

  return (
    <div
      ref={wrapperRef}
      className={classes.wrapper}
      data-stacked={stacked || undefined}
      data-browsing={characterListExpanded || undefined}
    >
      <LeaderboardHeader />
      <div className={classes.mainContent}>
        <LeaderboardSidebar stacked={stacked} characterName={characterName} />

        {/* Stacked, the build appears below the list only once a rank is open. */}
        <div
          ref={buildRef}
          className={classes.previewColumn}
          role='region'
          aria-label={characterName ? t(($) => $.Build.Region, { name: characterName }) : undefined}
          tabIndex={-1}
          hidden={stacked && (!hasSelection || characterListExpanded)}
        >
          <DefaultScoringProvider value={true}>
            <div className={classes.previewFrame}>
              <LeaderboardCharacterPreview compact={stacked} />
            </div>
          </DefaultScoringProvider>
        </div>
      </div>
    </div>
  )
}

function LeaderboardSidebar({ stacked, characterName }: { stacked: boolean, characterName: string }) {
  const { t } = useTranslation('leaderboardTab')
  const characterListExpanded = useLeaderboardTabStore((s) => s.characterListExpanded)
  const browsePanelRef = useRef<HTMLDivElement>(null)
  const detailPanelRef = useRef<HTMLDivElement>(null)

  // The sidebar swaps panels in place and makes the hidden one inert. If focus was in the panel being hidden (Back, or a
  // character row), move it to the panel now shown instead of losing it to the page.
  useLayoutEffect(() => {
    const [shown, hidden] = characterListExpanded
      ? [browsePanelRef.current, detailPanelRef.current]
      : [detailPanelRef.current, browsePanelRef.current]
    if (!shown || !hidden?.contains(document.activeElement)) return
    const target = characterListExpanded
      ? shown.querySelector<HTMLElement>('button[aria-current]') ?? shown.querySelector<HTMLElement>('button')
      : shown.querySelector<HTMLElement>('[role="listbox"]')
    target?.focus({ preventScroll: true })
  }, [characterListExpanded])

  const browsingClass = characterListExpanded ? classes.panelVisible : classes.panelHidden
  const detailClass = characterListExpanded ? classes.panelHidden : classes.panelVisible

  return (
    <div className={classes.sidebar}>
      <div ref={browsePanelRef} className={`${classes.panel} ${classes.panelBrowsing} ${browsingClass}`} inert={!characterListExpanded}>
        <CharacterListPanel />
      </div>
      <div ref={detailPanelRef} className={`${classes.panel} ${classes.panelDetail} ${detailClass}`} inert={characterListExpanded}>
        <UnstyledButton className={classes.backUnified} aria-label={t(($) => $.CharacterList.Back)} onClick={expandCharacterList}>
          <span className={classes.backUnifiedArrow}>
            <IconChevronLeft size={16} />
          </span>
          <span className={classes.backUnifiedLabel}>{characterName}</span>
        </UnstyledButton>

        <div className={classes.toolbarSlot}>
          <LeaderboardFilterControls />
        </div>

        <div className={classes.rankView}>
          <div className={classes.stripColumn}>
            <CollapsedCharacterStrip horizontal={stacked} />
          </div>
          <div className={classes.rankColumn}>
            <RankListPanel />
          </div>
        </div>
      </div>
    </div>
  )
}
