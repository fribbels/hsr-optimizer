// Only the first character needs a scored build. The rest exercise the full roster.
const relics = [
  { tid: 61291, mainAffixId: 1, substats: [3, 7, 8, 9] },
  { tid: 61292, mainAffixId: 1, substats: [7, 8, 9, 10] },
  { tid: 61293, mainAffixId: 5, substats: [6, 7, 8, 12] },
  { tid: 61294, mainAffixId: 2, substats: [1, 2, 8, 9] },
  { tid: 63255, mainAffixId: 4, substats: [4, 5, 8, 9] },
  { tid: 63256, mainAffixId: 2, substats: [5, 8, 9, 12] },
].map(({ tid, mainAffixId, substats }, index) => ({
  tid,
  mainAffixId,
  type: index + 1,
  level: 15,
  subAffixList: substats.map((affixId, index) => ({ affixId, cnt: index === 0 ? 3 : 2, step: 2 })),
}))

export function showcaseProfile(missingHead = false) {
  return {
    source: 'enka',
    detailInfo: {
      avatarDetailList: [
        {
          avatarId: 1505,
          rank: 2,
          equipment: { tid: 23058, level: 80, rank: 1 },
          relicList: missingHead ? relics.slice(1) : relics,
        },
        ...[1503, 1410, 1401, 1307, 1314, 1511, 1413].map((avatarId) => ({ avatarId })),
      ],
    },
  }
}
