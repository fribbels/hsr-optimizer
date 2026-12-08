import {
  createContext,
  useContext,
} from 'react'

// Scrolls the selected build into view after an explicit open from a rank, Your Aeons pennant or activity row.
// Only the stacked layout provides an implementation; side by side, the build is already beside the list.
export const RevealLeaderboardBuildContext = createContext<() => void>(() => {})

export const useRevealLeaderboardBuild = () => useContext(RevealLeaderboardBuildContext)
