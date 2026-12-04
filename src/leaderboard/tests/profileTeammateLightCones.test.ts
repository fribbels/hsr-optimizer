import { extractProfileTeammateLightCones } from 'leaderboard/ingest/profileTeammateLightCones'
import {
  countScoringVariants,
  expandScoringVariants,
} from 'leaderboard/scoring/scoringVariants'
import type { EidolonTierValue } from 'leaderboard/shared/eidolonConfig'
import type {
  LeaderboardScoringCandidate,
  ParsedCharacter,
  ProfileTeammateLightCones,
} from 'leaderboard/shared/types'
import { Evanescia } from 'lib/conditionals/character/1500/Evanescia'
import { Yaoguang } from 'lib/conditionals/character/1500/Yaoguang'
import { MushyShroomysAdventures } from 'lib/conditionals/lightcone/4star/MushyShroomysAdventures'
import { WhenSheDecidedToSee } from 'lib/conditionals/lightcone/5star/WhenSheDecidedToSee'
import { getGameMetadata } from 'lib/state/gameMetadata'
import { Metadata } from 'lib/state/metadataInitializer'
import type { LightConeId } from 'types/lightCone'
import { ScoringConfigType } from 'types/metadata'
import {
  describe,
  expect,
  test,
} from 'vitest'

Metadata.initialize()

function profileCharacter(lightCone: LightConeId, rank: number): ParsedCharacter {
  return {
    unconverted: { avatarId: Number(Yaoguang.id), equipment: { tid: lightCone, rank, level: 80 } },
    minified: { a: Number(Yaoguang.id), q: { t: Number(lightCone), r: rank } },
  }
}

function variantsInput(teammateLightCones?: ProfileTeammateLightCones) {
  const baseMetadata = getGameMetadata().characters[Evanescia.id].scoringMetadata.simulation!
  const candidate: LeaderboardScoringCandidate = {
    uid: 'profile-a',
    uidHash: 'hash-a',
    payloadHash: 'payload-a',
    fetchedAt: 1,
    characterId: Evanescia.id,
    character: {
      unconverted: { avatarId: Number(Evanescia.id), rank: 6 },
      minified: { a: Number(Evanescia.id), r: 6 },
      preFilterRank: 1,
      qualityOrder: 0,
    },
  }
  return {
    candidate,
    configType: ScoringConfigType.DPS,
    baseMetadata,
    leaderboardTeams: baseMetadata.leaderboardTeams!,
    eligibleTiers: [0, 2] as EidolonTierValue[],
    teammateLightCones,
  }
}

describe('profile teammate light cones', () => {
  test.each([1, 2, 3, 4, 5])('retains an equipped light cone at S%i without requiring eligible relics', (rank) => {
    const character = profileCharacter(WhenSheDecidedToSee.id, rank)
    expect(character.unconverted.relicList).toBeUndefined()
    expect(extractProfileTeammateLightCones([character])).toEqual({
      [Yaoguang.id]: { lightCone: WhenSheDecidedToSee.id, lightConeSuperimposition: rank },
    })
  })

  test.each([0, 6, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])('ignores invalid superimposition %s', (rank) => {
    expect(extractProfileTeammateLightCones([profileCharacter(WhenSheDecidedToSee.id, rank)])).toEqual({})
  })

  test('ignores missing equipment and unknown characters or light cones', () => {
    const unknownCharacter = profileCharacter(WhenSheDecidedToSee.id, 5)
    unknownCharacter.unconverted.avatarId = 999999
    expect(extractProfileTeammateLightCones([
      { unconverted: { avatarId: Number(Yaoguang.id) }, minified: { a: Number(Yaoguang.id) } },
      profileCharacter('999999' as LightConeId, 5),
      unknownCharacter,
    ])).toEqual({})
  })

  test.each([1, 2, 3, 4, 5])('scores Evanescia with showcased Yao Guang S%i instead of preset alternatives', (rank) => {
    const teammateLightCones = extractProfileTeammateLightCones([profileCharacter(WhenSheDecidedToSee.id, rank)])
    const input = variantsInput(teammateLightCones)
    const variants = expandScoringVariants(input)

    expect(countScoringVariants(input)).toBe(2)
    expect(variants).toHaveLength(2)
    for (const variant of variants) {
      expect(variant.simulationMetadata.teammates.find((t) => t.characterId === Yaoguang.id)).toMatchObject({
        lightCone: WhenSheDecidedToSee.id,
        lightConeSuperimposition: rank,
      })
    }
    expect(variants.map((variant) => variant.teamEidolon)).toEqual([0, 2])
    expect(new Set(variants.map((variant) => variant.teamId)).size).toBe(1)
  })

  test('uses a known equipped light cone even when it is not a preset choice', () => {
    const lightCone = '21065' as LightConeId
    const input = variantsInput(extractProfileTeammateLightCones([profileCharacter(lightCone, 2)]))
    const variants = expandScoringVariants(input)

    expect(variants).toHaveLength(2)
    expect(
      variants.every((variant) =>
        variant.simulationMetadata.teammates.some((t) => t.characterId === Yaoguang.id && t.lightCone === lightCone && t.lightConeSuperimposition === 2)
      ),
    ).toBe(true)
  })

  test('retains preset candidates and default ranks when teammate equipment is unavailable', () => {
    const input = variantsInput({})
    const variants = expandScoringVariants(input)

    expect(countScoringVariants(input)).toBe(4)
    expect(variants).toHaveLength(4)
    expect(
      variants.slice(0, 2).map((variant) => {
        const teammate = variant.simulationMetadata.teammates.find((t) => t.characterId === Yaoguang.id)!
        return [teammate.lightCone, teammate.lightConeSuperimposition]
      }),
    ).toEqual([
      [MushyShroomysAdventures.id, 5],
      [WhenSheDecidedToSee.id, 1],
    ])
  })
})
