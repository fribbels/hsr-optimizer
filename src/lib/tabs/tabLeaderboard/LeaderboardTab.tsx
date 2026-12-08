import { UnstyledButton } from '@mantine/core'
import { IconChevronLeft } from '@tabler/icons-react'
import { DefaultScoringProvider } from 'lib/hooks/useScoringMetadata'
import { TabVisibilityContext } from 'lib/hooks/useTabVisibility'
import { CharacterListPanel } from 'lib/tabs/tabLeaderboard/CharacterListPanel'
import { CollapsedCharacterStrip } from 'lib/tabs/tabLeaderboard/CollapsedCharacterStrip'
import { LeaderboardBanner } from 'lib/tabs/tabLeaderboard/LeaderboardBanner'
import { LeaderboardCharacterPreview } from 'lib/tabs/tabLeaderboard/LeaderboardCharacterPreview'
import { LeaderboardFilterControls } from 'lib/tabs/tabLeaderboard/LeaderboardFilterControls'
import { LeaderboardHeader } from 'lib/tabs/tabLeaderboard/LeaderboardHeader'
import classes from 'lib/tabs/tabLeaderboard/LeaderboardLayout.module.css'
import {
  expandCharacterList,
  getHashParam,
  initializeLeaderboardTab,
} from 'lib/tabs/tabLeaderboard/leaderboardTabController'
import { RankListPanel } from 'lib/tabs/tabLeaderboard/RankListPanel'
import { RevealLeaderboardBuildContext } from 'lib/tabs/tabLeaderboard/revealLeaderboardBuild'
import { useLeaderboardTabStore } from 'lib/tabs/tabLeaderboard/useLeaderboardTabStore'
import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { CharacterId } from 'types/character'

// At or below this tab width the rank list stacks above the build. Matches the `leaderboard` container
// queries that adapt the header and Your Aeons.
const STACKED_MAX_WIDTH = 1000

export function LeaderboardTab() {
  const { isActiveRef, addActivationListener } = useContext(TabVisibilityContext)
  const initializationStartedRef = useRef(false)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const buildRef = useRef<HTMLDivElement>(null)
  const openedByLinkRef = useRef(Boolean(getHashParam('b')))
  const [width, setWidth] = useState(0)
  const measured = width > 0
  const stacked = measured && width <= STACKED_MAX_WIDTH

  useEffect(() => {
    const initializeOnce = () => {
      if (initializationStartedRef.current) return

      initializationStartedRef.current = true
      void initializeLeaderboardTab()
    }

    if (isActiveRef.current) initializeOnce()
    return addActivationListener(initializeOnce)
  }, [addActivationListener, isActiveRef])

  useLayoutEffect(() => {
    const wrapper = wrapperRef.current
    if (!wrapper) return

    // A hidden tab measures 0; keep the last layout until it is shown again.
    function measureWidth() {
      const nextWidth = wrapper?.clientWidth
      if (nextWidth) setWidth(nextWidth)
    }

    measureWidth()
    const observer = new ResizeObserver(measureWidth)
    observer.observe(wrapper)
    return () => observer.disconnect()
  }, [])

  const characterListExpanded = useLeaderboardTabStore((s) => s.characterListExpanded)
  const selectedCharacterId = useLeaderboardTabStore((s) => s.selectedCharacterId)
  const selectedEntry = useLeaderboardTabStore((s) => s.selectedEntry)
  const { t: tGame } = useTranslation('gameData')

  const nameKey = selectedCharacterId?.startsWith('80') ? 'LongName' : 'Name'
  const characterName = selectedCharacterId ? tGame(($) => $.Characters[selectedCharacterId as CharacterId][nameKey]) : ''

  const browsingClass = characterListExpanded ? classes.panelVisible : classes.panelHidden
  const detailClass = characterListExpanded ? classes.panelHidden : classes.panelVisible

  const revealBuild = useCallback(() => {
    if (!stacked || !useLeaderboardTabStore.getState().selectedEntry) return
    requestAnimationFrame(() => buildRef.current?.scrollIntoView({ block: 'start' }))
  }, [stacked])

  // A shared build link opens with its build in view, once the first measurement has chosen the layout.
  useEffect(() => {
    if (!measured || !selectedEntry || !openedByLinkRef.current || !isActiveRef.current) return
    openedByLinkRef.current = false
    revealBuild()
  }, [measured, selectedEntry, revealBuild, isActiveRef])

  return (
    <RevealLeaderboardBuildContext value={revealBuild}>
      <div
        ref={wrapperRef}
        className={classes.wrapper}
        data-stacked={stacked || undefined}
        data-browsing={characterListExpanded || undefined}
      >
        <LeaderboardHeader />
        <div className={classes.mainContent}>
          <div className={classes.sidebar}>
            <div className={`${classes.panel} ${classes.panelBrowsing} ${browsingClass}`} inert={!characterListExpanded}>
              <CharacterListPanel />
            </div>
            <div className={`${classes.panel} ${classes.panelDetail} ${detailClass}`} inert={characterListExpanded}>
              <UnstyledButton className={classes.backUnified} onClick={expandCharacterList}>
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

          {/* Stacked, the build appears below the list only once a rank is open. */}
          <div ref={buildRef} className={classes.previewColumn} hidden={stacked && (!selectedEntry || characterListExpanded)}>
            <DefaultScoringProvider value={true}>
              <div className={classes.previewFrame}>
                {!stacked && <LeaderboardBanner />}
                <LeaderboardCharacterPreview compact={stacked} />
              </div>
            </DefaultScoringProvider>
          </div>
        </div>
      </div>
    </RevealLeaderboardBuildContext>
  )
}
