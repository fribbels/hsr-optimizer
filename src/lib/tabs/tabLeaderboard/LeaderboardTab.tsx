import { UnstyledButton } from '@mantine/core'
import { useSessionStorage } from '@mantine/hooks'
import { IconChevronLeft } from '@tabler/icons-react'
import { DefaultScoringProvider } from 'lib/hooks/useScoringMetadata'
import { TabVisibilityContext } from 'lib/hooks/useTabVisibility'
import { CharacterListPanel } from 'lib/tabs/tabLeaderboard/CharacterListPanel'
import { CollapsedCharacterStrip } from 'lib/tabs/tabLeaderboard/CollapsedCharacterStrip'
import { LeaderboardBanner } from 'lib/tabs/tabLeaderboard/LeaderboardBanner'
import { LeaderboardCharacterPreview } from 'lib/tabs/tabLeaderboard/LeaderboardCharacterPreview'
import { LeaderboardFilterControls } from 'lib/tabs/tabLeaderboard/LeaderboardFilterControls'
import {
  LeaderboardActivity,
  LeaderboardHeader,
} from 'lib/tabs/tabLeaderboard/LeaderboardHeader'
import classes from 'lib/tabs/tabLeaderboard/LeaderboardLayout.module.css'
import {
  expandCharacterList,
  getHashParam,
  initializeLeaderboardTab,
  selectLeaderboardCharacter,
} from 'lib/tabs/tabLeaderboard/leaderboardTabController'
import { RankListPanel } from 'lib/tabs/tabLeaderboard/RankListPanel'
import {
  LeaderboardTrialPanel,
  type TrialDestination,
} from 'lib/tabs/tabLeaderboard/trials/LeaderboardTrialPanel'
import {
  type LeaderboardTrials,
  preferredTrials,
  TrialOpenBuildContext,
  TrialSettingsContext,
  useLeaderboardTrials,
} from 'lib/tabs/tabLeaderboard/trials/leaderboardTrials'
import { useLeaderboardTabStore } from 'lib/tabs/tabLeaderboard/useLeaderboardTabStore'
import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { CharacterId } from 'types/character'

export function LeaderboardTab() {
  return import.meta.env.DEV ? <LeaderboardTrialWorkspace /> : <LeaderboardPage />
}

function LeaderboardTrialWorkspace() {
  const [settings, setSettings] = useSessionStorage<LeaderboardTrials>({
    key: 'leaderboard-layout-trials-v1',
    defaultValue: preferredTrials,
    getInitialValueInEffect: false,
  })
  const [width, setWidth] = useSessionStorage({
    key: 'leaderboard-trial-width',
    defaultValue: 0,
    getInitialValueInEffect: false,
  })
  return (
    <TrialSettingsContext value={settings}>
      <LeaderboardPage
        previewWidth={width}
        renderControls={(jump) => <LeaderboardTrialPanel settings={settings} onChange={setSettings} width={width} onWidthChange={setWidth} onJump={jump} />}
      />
    </TrialSettingsContext>
  )
}

function LeaderboardPage({ previewWidth, renderControls }: {
  previewWidth?: number,
  renderControls?: (jump: (destination: TrialDestination) => void) => React.ReactNode,
}) {
  const { isActiveRef, addActivationListener } = useContext(TabVisibilityContext)
  const initializationStartedRef = useRef(false)
  const trials = useLeaderboardTrials()
  const page = useRef<HTMLDivElement>(null)
  const board = useRef<HTMLDivElement>(null)
  const build = useRef<HTMLDivElement>(null)
  const [buildOpen, setBuildOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const openedByLink = useRef(Boolean(getHashParam('b')))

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
  const selectedEntry = useLeaderboardTabStore((s) => s.selectedEntry)
  const separateBuild = trials.flow === 'detail' && buildOpen && !!selectedEntry && !characterListExpanded
  const adapted = trials.flow !== 'original'
  const { t: tGame } = useTranslation('gameData')

  const nameKey = selectedCharacterId?.startsWith('80') ? 'LongName' : 'Name'
  const characterName = selectedCharacterId ? tGame(($) => $.Characters[selectedCharacterId as CharacterId][nameKey]) : ''

  const browsingClass = characterListExpanded ? classes.panelVisible : classes.panelHidden
  const detailClass = characterListExpanded ? classes.panelHidden : classes.panelVisible

  const showBuild = useCallback(() => {
    if (trials.flow === 'original' || !useLeaderboardTabStore.getState().selectedEntry) return
    setBuildOpen(true)
    requestAnimationFrame(() => {
      if (trials.flow === 'panels') board.current?.scrollIntoView({ block: 'start' })
      else build.current?.scrollIntoView({ block: 'start' })
    })
  }, [trials.flow])

  useEffect(() => {
    if (!selectedEntry || !openedByLink.current || !isActiveRef.current) return
    openedByLink.current = false
    showBuild()
  }, [selectedEntry, showBuild, isActiveRef])

  function showRanks() {
    setBuildOpen(false)
    requestAnimationFrame(() => board.current?.scrollIntoView({ block: 'start' }))
  }

  function jump(destination: TrialDestination) {
    if (destination === 'header') {
      page.current?.scrollIntoView({ block: 'start' })
      return
    }
    const state = useLeaderboardTabStore.getState()
    if (state.characterListExpanded || !state.selectedEntry) {
      const id = state.selectedCharacterId ?? state.sortedCharacters.find((id) => state.topScores[id])
      if (id) selectLeaderboardCharacter(id, state.selectedBuildId ? { buildId: state.selectedBuildId } : undefined)
    }
    if (destination === 'ranks') {
      if (board.current) board.current.scrollLeft = 0
      showRanks()
    } else if (adapted) {
      showBuild()
    } else {
      requestAnimationFrame(() => build.current?.scrollIntoView({ block: 'start', inline: 'start' }))
    }
  }

  return (
    <TrialOpenBuildContext value={showBuild}>
      <div
        ref={page}
        className={classes.wrapper}
        data-lb-flow={trials.flow}
        data-lb-strip={trials.strip}
        data-lb-rows={trials.rows}
        data-lb-filters={trials.filters}
        data-lb-preview={trials.preview}
        data-build-open={separateBuild || undefined}
        data-browsing={characterListExpanded || undefined}
        style={previewWidth ? { maxWidth: `calc(${previewWidth}px - 2 * var(--page-gutter))` } : undefined}
      >
        <LeaderboardHeader />
        <div ref={board} className={classes.mainContent}>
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
                {trials.strip === 'picker' && (
                  <button
                    type='button'
                    className={classes.pickerToggle}
                    aria-expanded={pickerOpen}
                    onClick={() => setPickerOpen(!pickerOpen)}
                  >
                    {pickerOpen ? 'Close character switcher' : 'Switch character'}
                  </button>
                )}
                <div className={classes.stripColumn} hidden={trials.strip === 'picker' && !pickerOpen}>
                  <CollapsedCharacterStrip onSelect={() => setPickerOpen(false)} />
                </div>
                <div className={classes.rankColumn}>
                  <RankListPanel />
                </div>
              </div>
            </div>
          </div>

          <div
            ref={build}
            className={classes.previewColumn}
            hidden={adapted && (!selectedEntry || characterListExpanded || (trials.flow === 'detail' && !separateBuild))}
          >
            <DefaultScoringProvider value={true}>
              <div className={classes.previewFrame}>
                {!adapted && trials.preview === 'original' && <LeaderboardBanner />}
                <LeaderboardCharacterPreview compact={adapted || trials.preview !== 'original'} />
              </div>
            </DefaultScoringProvider>
          </div>
        </div>
        {trials.activity === 'below' && <LeaderboardActivity />}
      </div>
      {renderControls?.(jump)}
    </TrialOpenBuildContext>
  )
}
