import { scoreProfile } from 'leaderboard/scoring/scorer'
import {
  createLeaderboardMetrics,
  emptyBuildScoreCacheStats,
} from 'leaderboard/shared/metrics'
import { gunzipBase64Text } from 'leaderboard/shared/nodeFacade'
import {
  expandCharacter,
  type MinifiedProfile,
} from 'leaderboard/shared/profileCompression'
import type { LeaderboardBuildScore } from 'leaderboard/shared/scoreLeaderboardBuild'
import type { LeaderboardScoringProfile } from 'leaderboard/shared/types'
import { compressedProfileSampleBase64 } from 'leaderboard/tests/leaderboardProfileSample'
import { Evanescia } from 'lib/conditionals/character/1500/Evanescia'
import { Yaoguang } from 'lib/conditionals/character/1500/Yaoguang'
import { WhenSheDecidedToSee } from 'lib/conditionals/lightcone/5star/WhenSheDecidedToSee'
import { Metadata } from 'lib/state/metadataInitializer'
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest'

const scoreMocks = vi.hoisted(() => ({ scoreLeaderboardBuild: vi.fn() }))
vi.mock('leaderboard/shared/scoreLeaderboardBuild', () => scoreMocks)

Metadata.initialize()

describe('scoring with showcased teammate equipment', () => {
  test('passes actual teammate ranks into scoring and output, and separates S1/S5 cache keys', async () => {
    const sample = JSON.parse(gunzipBase64Text(compressedProfileSampleBase64)) as MinifiedProfile
    const minified = {
      ...sample.a[0],
      a: Number(Evanescia.id),
      e: undefined,
      r: 0,
      q: { t: Number(Evanescia.defaultLightCone), r: 1 },
    }
    const profile: LeaderboardScoringProfile = {
      uid: 'test-profile',
      fetchedAt: 1,
      payloadHash: 'profile-hash',
      characters: [{ unconverted: expandCharacter(minified), minified, preFilterRank: 1, qualityOrder: 0 }],
      teammateLightCones: {
        [Yaoguang.id]: { lightCone: WhenSheDecidedToSee.id, lightConeSuperimposition: 1 },
      },
    }
    const score: LeaderboardBuildScore = {
      percent: 1.6,
      originalSimScore: 100,
      baselineSimScore: 50,
      benchmarkSimScore: 80,
      maximumSimScore: 120,
      originalSpd: 100,
      spdBenchmark: undefined,
      simulationFlags: {
        overcapCritRate: false,
        simPoetActive: false,
        characterPoetActive: false,
        forceErrRope: false,
        benchmarkBasicSpdTarget: 0,
        benchmarkBasicResTarget: 0,
      },
    }
    scoreMocks.scoreLeaderboardBuild.mockReset().mockResolvedValue(score)
    const cache = {
      get: vi.fn((_key: string): LeaderboardBuildScore | null => null),
      set: vi.fn(),
      getOrCompute: vi.fn(),
      stats: emptyBuildScoreCacheStats,
      flush: vi.fn(),
      clear: () => ({ deletedRows: 0 }),
      prune: () => ({ deletedRows: 0 }),
    }
    const input = {
      profile,
      versions: { global: 5, characters: {}, lightCones: {} },
      globalVersion: 5,
      searchRunner: vi.fn(),
      metrics: createLeaderboardMetrics(),
      buildScoreCache: cache,
    }
    const first = await scoreProfile(input)
    profile.teammateLightCones![Yaoguang.id]!.lightConeSuperimposition = 5
    const second = await scoreProfile(input)

    expect(first.failures).toEqual([])
    expect(second.failures).toEqual([])
    expect(first.entries).toHaveLength(1)
    expect(second.entries).toHaveLength(1)
    expect(first.entries[0].data.team.find((t) => t.characterId === Yaoguang.id)).toMatchObject({
      lightCone: WhenSheDecidedToSee.id,
      lightConeSuperimposition: 1,
    })
    expect(second.entries[0].data.team.find((t) => t.characterId === Yaoguang.id)).toMatchObject({
      lightCone: WhenSheDecidedToSee.id,
      lightConeSuperimposition: 5,
    })
    expect(scoreMocks.scoreLeaderboardBuild).toHaveBeenCalledTimes(2)
    expect(cache.get.mock.calls[0][0]).not.toBe(cache.get.mock.calls[1][0])
  })
})
