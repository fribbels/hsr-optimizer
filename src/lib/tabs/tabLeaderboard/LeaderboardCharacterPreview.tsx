import { publicToConfigType } from 'leaderboard/shared/configTypeMapping'
import { CharacterPreview } from 'lib/characterPreview/CharacterPreview'
import { ShowcaseSource } from 'lib/characterPreview/CharacterPreviewComponents'
import { CharacterPreviewScoringProvider } from 'lib/characterPreview/CharacterPreviewScoringContext'
import type {
  InjectedScoreData,
  InjectedScoringInput,
} from 'lib/characterPreview/characterPreviewTypes'
import {
  CardZoomToggle,
  useCardZoom,
} from 'lib/characterPreview/useCardZoom'
import { cardDetailScale } from 'lib/constants/constantsUi'
import { LeaderboardBanner } from 'lib/tabs/tabLeaderboard/LeaderboardBanner'
import classes from 'lib/tabs/tabLeaderboard/LeaderboardCharacterPreview.module.css'
import type { LeaderboardTeammate } from 'lib/tabs/tabLeaderboard/leaderboardTabTypes'
import { useLeaderboardTabStore } from 'lib/tabs/tabLeaderboard/useLeaderboardTabStore'
import {
  type CSSProperties,
  useDeferredValue,
  useMemo,
} from 'react'
import { ScoringConfigType } from 'types/metadata'

/**
 * The banner and build card for the selected rank. Compact fits both to the column, keeps the banner at the fitted width
 * while Detail zooms the card, and puts the Fit/Detail toggle between them so it stays in reach.
 */
export function LeaderboardCharacterPreview({ compact }: { compact: boolean }) {
  const selectedEntry = useLeaderboardTabStore((s) => s.selectedEntry)
  const expandedCharacter = useLeaderboardTabStore((s) => s.expandedCharacter)
  const activeConfigType = useLeaderboardTabStore((s) => s.activeConfigType)
  const leaderboardScoreData = useLeaderboardTabStore((s) => s.leaderboardScoreData)
  const selectedCharacterId = useLeaderboardTabStore((s) => s.selectedCharacterId)

  const deferredCharacter = useDeferredValue(expandedCharacter)
  const deferredEntry = useDeferredValue(selectedEntry)
  const deferredScoreData = useDeferredValue(leaderboardScoreData)
  const deferredConfigType = useDeferredValue(activeConfigType)
  // Each build opens fitted.
  const cardZoom = useCardZoom(compact, deferredEntry?.buildId)

  const scoringInput = useMemo<InjectedScoringInput | undefined>(() => {
    if (!deferredScoreData) return undefined
    const ct = deferredConfigType ? publicToConfigType(deferredConfigType) : ScoringConfigType.DPS
    return buildScoringInput(deferredScoreData, ct, deferredEntry?.team, deferredEntry?.deprioritizeBuffs)
  }, [deferredScoreData, deferredConfigType, deferredEntry?.team, deferredEntry?.deprioritizeBuffs])

  if (!deferredCharacter || !selectedCharacterId || !scoringInput) {
    return (
      <>
        {!compact && <LeaderboardBanner />}
        <div className={compact ? classes.compactPlaceholder : classes.placeholder} />
      </>
    )
  }

  const previewId = `leaderboard-${selectedCharacterId}`
  // fitScale is 0 until the card viewport is measured. Until then the card draws at cardDetailScale, so the banner matches.
  const bannerScale = cardZoom.fitScale || cardDetailScale

  return (
    <>
      {compact
        ? (
          <div className={classes.compactBanner} style={{ '--banner-scale': bannerScale } as CSSProperties}>
            <LeaderboardBanner />
          </div>
        )
        : <LeaderboardBanner />}
      {cardZoom.canZoom && <CardZoomToggle zoom={cardZoom} controls={previewId} className={classes.zoomToggle} />}
      <CharacterPreviewScoringProvider value={scoringInput}>
        <CharacterPreview
          id={previewId}
          character={deferredCharacter}
          source={ShowcaseSource.LEADERBOARD}
          compact={compact}
          cardScale={compact ? cardZoom.scale : 1}
          cardScrollRef={compact ? cardZoom.viewportRef : undefined}
        />
      </CharacterPreviewScoringProvider>
    </>
  )
}

function buildScoringInput(
  scoreData: InjectedScoreData,
  configType: ScoringConfigType,
  team?: LeaderboardTeammate[],
  deprioritizeBuffs?: boolean,
): InjectedScoringInput {
  return {
    configType,
    score: scoreData,
    simulationMetadataOverride: team
      ? {
        teammates: team.map((tm) => ({
          characterId: tm.characterId,
          lightCone: tm.lightCone,
          characterEidolon: tm.characterEidolon,
          characterEx: tm.characterEx,
          lightConeSuperimposition: tm.lightConeSuperimposition,
        })),
        deprioritizeBuffs,
      }
      : undefined,
  }
}
