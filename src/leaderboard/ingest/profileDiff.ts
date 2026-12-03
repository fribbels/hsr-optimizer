import type {
  IncrementalProfileDiff,
  ProfilePayloadIndex,
} from 'leaderboard/shared/types'

export function diffProfilePayloads(input: {
  previous: ProfilePayloadIndex | null,
  current: ProfilePayloadIndex,
}): IncrementalProfileDiff {
  const { previous, current } = input
  const currentUids = Object.keys(current.profiles)

  const unchangedUids = new Set<string>()
  const changedUids = new Set<string>()
  const newUids = new Set<string>()
  const missingUids = new Set<string>()

  if (previous === null) {
    for (const uid of currentUids) {
      newUids.add(uid)
    }
    return { unchangedUids, changedUids, newUids, missingUids }
  }

  for (const uid of currentUids) {
    const previousEntry = previous.profiles[uid]
    if (!previousEntry) {
      newUids.add(uid)
    } else if (previousEntry.payloadHash === current.profiles[uid].payloadHash) {
      unchangedUids.add(uid)
    } else {
      changedUids.add(uid)
    }
  }

  for (const uid of Object.keys(previous.profiles)) {
    if (!Object.hasOwn(current.profiles, uid)) {
      missingUids.add(uid)
    }
  }

  return { unchangedUids, changedUids, newUids, missingUids }
}
