import {
  hashObject,
  sha256Text,
  stableJson,
} from 'leaderboard/shared/hash'
import type { PreviewRelics } from 'lib/characterPreview/characterPreviewController'
import type { ExFlags } from 'types/character'
import type {
  ScoringConfigType,
  SimulationMetadata,
} from 'types/metadata'
import type { Relic } from 'types/relic'

function stripRelicIds(relics: PreviewRelics): PreviewRelics {
  return Object.fromEntries(
    Object.entries(relics).map(([part, relic]) => {
      if (!relic) return [part, null]

      const { id, ...cacheableRelic } = relic as Relic
      return [part, cacheableRelic]
    }),
  ) as PreviewRelics
}

export function buildStrippedRelicHash(relics: PreviewRelics): string {
  return hashObject(stripRelicIds(relics))
}

export function buildLeaderboardBuildScoreCacheKey(input: {
  globalVersion: number,
  dependencyDigest: string,
  configType: ScoringConfigType,
  simulationMetadata: SimulationMetadata,
  characterEidolon: number,
  characterEx: ExFlags,
  lightConeSuperimposition: number,
  singleRelicByPart?: PreviewRelics,
  strippedRelicHash?: string,
  spdBenchmark: number | null,
  refreshVersion?: string,
}): string {
  // Neither field changes a build's score: leaderboardEnabled only toggles the UI and
  // prefilterWeights only picks which builds get scored. Leaving them out keeps cached scores valid.
  const {
    leaderboardEnabled: _leaderboardEnabled,
    prefilterWeights: _prefilterWeights,
    ...hashableSimulationMetadata
  } = input.simulationMetadata

  const preimage = {
    globalVersion: input.globalVersion,
    dependencyDigest: input.dependencyDigest,
    configType: input.configType,
    simulationMetadataHash: hashObject(hashableSimulationMetadata),
    characterEidolon: input.characterEidolon,
    characterEx: input.characterEx,
    lightConeSuperimposition: input.lightConeSuperimposition,
    strippedRelicHash: input.strippedRelicHash ?? buildStrippedRelicHash(input.singleRelicByPart!),
    spdBenchmark: input.spdBenchmark,
    ...(input.refreshVersion ? { refreshVersion: input.refreshVersion } : {}),
  }

  return sha256Text(stableJson(preimage))
}
