import { LEADERBOARD_CONFIG_TYPES } from 'leaderboard/shared/configTypeMapping'
import { LEADERBOARD_FILTER_ALL } from 'leaderboard/shared/eidolonConfig'
import { deriveVisibleEntries } from 'lib/tabs/tabLeaderboard/deriveVisibleEntries'
import { loadCharacterData } from 'lib/tabs/tabLeaderboard/leaderboardDataLoader'
import { LeaderboardExFilter } from 'lib/tabs/tabLeaderboard/leaderboardTabTypes'
import type { UserLeaderboardRank } from 'lib/tabs/tabLeaderboard/leaderboardUidLookup'
import type { CharacterId } from 'types/character'

// Keep the same lineup between sample counts. Each pennant opens the ranked build it actually displays.
const PREFERRED_CHARACTERS: readonly CharacterId[] = ['1213', '1401', '1508', '1014', '1305', '1414', '1204', '1408']
const SAMPLE_RANKS = [1, 3, 5, 9, 11, 17, 23, 27]

export function sampleUserRanks(availableCharacters: CharacterId[], count: number, topNPublic: number): UserLeaderboardRank[] {
  const ranks: UserLeaderboardRank[] = []
  for (const characterId of new Set([...PREFERRED_CHARACTERS, ...availableCharacters])) {
    if (ranks.length === count) break
    const characterData = loadCharacterData(characterId)
    if (!characterData) continue
    for (const configType of LEADERBOARD_CONFIG_TYPES) {
      const entries = deriveVisibleEntries({
        characterData,
        activeConfigType: configType,
        activeTeamId: LEADERBOARD_FILTER_ALL,
        filterCharacterEidolon: LEADERBOARD_FILTER_ALL,
        filterCharacterEx: LeaderboardExFilter.All,
        topNPublic,
      })
      const entry = entries[Math.min(SAMPLE_RANKS[ranks.length], entries.length) - 1]
      if (!entry) continue
      ranks.push({ characterId, configType, teamId: LEADERBOARD_FILTER_ALL, rank: entry.rank, buildId: entry.buildId, score: entry.score })
      break
    }
  }
  return ranks.sort((a, b) => a.rank - b.rank)
}
