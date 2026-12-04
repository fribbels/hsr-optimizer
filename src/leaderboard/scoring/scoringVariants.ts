import {
  type EidolonTierValue,
  eidolonToGroup,
  FIXED_TEAMMATE_OVERRIDES,
  getTeammateLcSuperimposition,
  TEAMMATE_EIDOLON_CAPS,
} from 'leaderboard/shared/eidolonConfig'
import type {
  LeaderboardScoreCandidateConfigInput,
  LeaderboardScoringCandidate,
  LeaderboardSimulationMetadata,
  ProfileTeammateLightCone,
  ProfileTeammateLightCones,
} from 'leaderboard/shared/types'
import { getCharacterConfig } from 'lib/conditionals/resolver/characterConfigRegistry'
import { SCORING_CONFIG_REGISTRY } from 'lib/scoring/scoringConfig'
import type { Teammate } from 'types/form'
import type {
  LeaderboardTeam,
  LeaderboardTeammate,
  ScoringConfigType,
  SimulationMetadata,
} from 'types/metadata'

export type ExpandScoringVariantsInput = {
  candidate: LeaderboardScoringCandidate,
  configType: ScoringConfigType,
  baseMetadata: SimulationMetadata,
  leaderboardTeams: LeaderboardTeam[],
  eligibleTiers: EidolonTierValue[],
  teammateLightCones?: ProfileTeammateLightCones,
}

export type CountScoringVariantsInput = Pick<
  ExpandScoringVariantsInput,
  'leaderboardTeams' | 'eligibleTiers' | 'teammateLightCones'
>

export type LeaderboardScoringVariant = LeaderboardScoreCandidateConfigInput

export function expandScoringVariants(input: ExpandScoringVariantsInput): LeaderboardScoringVariant[] {
  const variants: LeaderboardScoringVariant[] = []

  for (const team of input.leaderboardTeams) {
    const teamId = buildTeamId(team)
    const lcPermutations = cartesianLcPermutations(team.teammates.map((t) => getLightConeOptions(t, input.teammateLightCones)))

    for (const tier of input.eligibleTiers) {
      const teamTier = eidolonToGroup(tier)
      for (const lcCombo of lcPermutations) {
        variants.push({
          candidate: input.candidate,
          configType: input.configType,
          teamId,
          simulationMetadata: buildSimulationMetadata({
            baseMetadata: input.baseMetadata,
            configType: input.configType,
            team,
            tierEidolon: tier,
            lcCombo,
          }),
          teamEidolon: tier,
          teamTier,
        })
      }
    }
  }

  return variants
}

export function countScoringVariants(input: CountScoringVariantsInput): number {
  let total = 0
  for (const team of input.leaderboardTeams) {
    total += input.eligibleTiers.length * team.teammates.reduce(
      (count, teammate) => count * getLightConeOptions(teammate, input.teammateLightCones).length,
      1,
    )
  }
  return total
}

function buildTeamId(team: LeaderboardTeam): string {
  return team.teammates.map((t) => t.characterId).sort().join('|')
}

function getLightConeOptions(teammate: LeaderboardTeammate, profileLightCones?: ProfileTeammateLightCones): ProfileTeammateLightCone[] {
  const equipped = profileLightCones?.[teammate.characterId]
  if (equipped) return [equipped]

  return teammate.lightCones.map((lightCone) => ({
    lightCone,
    lightConeSuperimposition: getTeammateLcSuperimposition(teammate.characterId, lightCone),
  }))
}

function buildSimulationMetadata(input: {
  baseMetadata: SimulationMetadata,
  configType: ScoringConfigType,
  team: LeaderboardTeam,
  tierEidolon: EidolonTierValue,
  lcCombo: ProfileTeammateLightCone[],
}): LeaderboardSimulationMetadata {
  const teammates: Teammate[] = input.team.teammates.map((t, i) => {
    const fixed = FIXED_TEAMMATE_OVERRIDES[t.characterId]
    const cap = TEAMMATE_EIDOLON_CAPS[t.characterId]
    const baseEidolon = fixed?.eidolon ?? input.tierEidolon
    const characterConfig = getCharacterConfig(t.characterId)
    const defaultEx = characterConfig ? characterConfig.supportedExFlags : 0
    const characterEx = t.characterEx ?? defaultEx
    return {
      characterId: t.characterId,
      lightCone: input.lcCombo[i].lightCone,
      characterEidolon: cap != null ? Math.min(baseEidolon, cap) : baseEidolon,
      characterEx,
      lightConeSuperimposition: input.lcCombo[i].lightConeSuperimposition,
      teamRelicSet: t.teamRelicSet,
      teamOrnamentSet: t.teamOrnamentSet,
    }
  })

  const metadata = {
    ...input.baseMetadata,
    teammates,
    leaderboardTeams: undefined,
  }

  if (SCORING_CONFIG_REGISTRY[input.configType].supportsDeprioritizeBuffs && input.team.deprioritizeBuffs != null) {
    metadata.deprioritizeBuffs = input.team.deprioritizeBuffs
  }

  return metadata
}

function cartesianLcPermutations(lcArrays: ProfileTeammateLightCone[][]): ProfileTeammateLightCone[][] {
  let result: ProfileTeammateLightCone[][] = [[]]
  for (const lcs of lcArrays) {
    const next: ProfileTeammateLightCone[][] = []
    for (const combo of result) {
      for (const lc of lcs) {
        next.push([...combo, lc])
      }
    }
    result = next
  }
  return result
}
