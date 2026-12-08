import { Button } from '@mantine/core'
import {
  useElementSize,
  useMergedRef,
} from '@mantine/hooks'
import { publicToConfigType } from 'leaderboard/shared/configTypeMapping'
import { CharacterPreview } from 'lib/characterPreview/CharacterPreview'
import { ShowcaseSource } from 'lib/characterPreview/CharacterPreviewComponents'
import { CharacterPreviewScoringProvider } from 'lib/characterPreview/CharacterPreviewScoringContext'
import type {
  InjectedScoreData,
  InjectedScoringInput,
} from 'lib/characterPreview/characterPreviewTypes'
import {
  cardDetailScale,
  cardStatsCenter,
  cardTotalW,
  parentH,
} from 'lib/constants/constantsUi'
import { LeaderboardBanner } from 'lib/tabs/tabLeaderboard/LeaderboardBanner'
import type { LeaderboardTeammate } from 'lib/tabs/tabLeaderboard/leaderboardTabTypes'
import { useLeaderboardTrials } from 'lib/tabs/tabLeaderboard/trials/leaderboardTrials'
import { useLeaderboardTabStore } from 'lib/tabs/tabLeaderboard/useLeaderboardTabStore'
import {
  useDeferredValue,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { ScoringConfigType } from 'types/metadata'

export function LeaderboardCharacterPreview({ compact }: { compact: boolean }) {
  const { preview } = useLeaderboardTrials()
  const { t } = useTranslation('relicScorerTab', { keyPrefix: 'MobileCard' })
  const [override, setOverride] = useState<{ buildId: string, preview: typeof preview, zoomed: boolean } | null>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const revealOnFit = useRef(false)
  const size = useElementSize<HTMLDivElement>()
  const measure = useMergedRef(viewport, size.ref)
  const fit = Math.min(1, size.width / cardTotalW)
  const selectedEntry = useLeaderboardTabStore((s) => s.selectedEntry)
  const expandedCharacter = useLeaderboardTabStore((s) => s.expandedCharacter)
  const activeConfigType = useLeaderboardTabStore((s) => s.activeConfigType)
  const leaderboardScoreData = useLeaderboardTabStore((s) => s.leaderboardScoreData)
  const selectedCharacterId = useLeaderboardTabStore((s) => s.selectedCharacterId)

  const deferredCharacter = useDeferredValue(expandedCharacter)
  const deferredEntry = useDeferredValue(selectedEntry)
  const deferredScoreData = useDeferredValue(leaderboardScoreData)
  const deferredConfigType = useDeferredValue(activeConfigType)
  const buildId = deferredEntry?.buildId
  const zoomed = override && override.buildId === buildId && override.preview === preview ? override.zoomed : preview === 'zoom'
  const scale = zoomed ? Math.max(cardDetailScale, fit) : fit || 1

  useLayoutEffect(() => {
    if (!compact || !viewport.current || !size.width) return
    viewport.current.scrollLeft = zoomed ? cardStatsCenter * scale - size.width / 2 : 0
    if (revealOnFit.current) {
      revealOnFit.current = false
      viewport.current.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [compact, zoomed, scale, size.width, buildId])

  const scoringInput = useMemo<InjectedScoringInput | undefined>(() => {
    if (!deferredScoreData) return undefined
    const ct = deferredConfigType ? publicToConfigType(deferredConfigType) : ScoringConfigType.DPS
    return buildScoringInput(deferredScoreData, ct, deferredEntry?.team, deferredEntry?.deprioritizeBuffs)
  }, [deferredScoreData, deferredConfigType, deferredEntry?.team, deferredEntry?.deprioritizeBuffs])

  if (!deferredCharacter || !selectedCharacterId || !scoringInput) {
    return <div style={{ borderRadius: 6, width: cardTotalW, height: parentH, border: '1px solid rgba(255, 255, 255, 0.1)' }} />
  }

  return (
    <CharacterPreviewScoringProvider value={scoringInput}>
      <CharacterPreview
        id={`leaderboard-${selectedCharacterId}`}
        character={deferredCharacter}
        source={ShowcaseSource.LEADERBOARD}
        compact={compact}
        cardScale={compact ? scale : 1}
        cardScrollRef={compact ? measure : undefined}
        cardHeader={compact && <LeaderboardBanner />}
        zoomControl={compact && buildId && fit > 0 && fit < cardDetailScale && (
          <Button
            size='xs'
            variant='default'
            aria-controls={`leaderboard-${selectedCharacterId}`}
            onClick={() => {
              revealOnFit.current = zoomed
              setOverride({ buildId, preview, zoomed: !zoomed })
            }}
          >
            {zoomed ? t(($) => $.Fit) : t(($) => $.Detail)}
          </Button>
        )}
      />
    </CharacterPreviewScoringProvider>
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
