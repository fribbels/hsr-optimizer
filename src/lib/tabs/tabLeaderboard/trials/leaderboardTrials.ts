import {
  createContext,
  useContext,
} from 'react'

export const trialOptions = {
  flow: { original: 'Original canvas', detail: 'Separate build view', stack: 'List then build', panels: 'Compare in place' },
  rows: { original: 'Original', tight: 'Single line', twoLine: 'Two lines' },
  strip: { original: 'Side rail', top: 'Portrait ribbon', picker: 'Expandable ribbon' },
  filters: { original: 'Original', stacked: 'Labels above', inline: 'Inline' },
  header: { original: 'Original', aligned: 'Aligned edges', compact: 'Compact' },
  activity: { original: 'Original table', twoLine: 'Two lines', digest: 'Digest', below: 'After the board' },
  aeons: { original: 'Original', rail: 'Short rail', gallery: 'Portrait gallery', grid: 'Grid' },
  sample: { saved: 'Saved UID', zero: '0', one: '1', two: '2', eight: '8' },
  preview: { original: 'Wide canvas', fit: 'Fit build card', zoom: 'Start on stats' },
} as const

export type LeaderboardTrials = { [K in keyof typeof trialOptions]: keyof typeof trialOptions[K] }

export const originalTrials: LeaderboardTrials = {
  flow: 'original',
  rows: 'original',
  strip: 'original',
  filters: 'original',
  header: 'original',
  activity: 'original',
  aeons: 'original',
  sample: 'saved',
  preview: 'original',
}

const boardFirst: LeaderboardTrials = {
  flow: 'detail',
  rows: 'tight',
  strip: 'top',
  filters: 'inline',
  header: 'compact',
  activity: 'below',
  aeons: 'rail',
  sample: 'eight',
  preview: 'fit',
}

export const preferredTrials: LeaderboardTrials = {
  ...originalTrials,
  flow: 'stack',
  strip: 'top',
  aeons: 'grid',
  sample: 'eight',
}

export const trialPresets = [
  { label: 'Original', settings: originalTrials },
  { label: 'Preferred', settings: preferredTrials },
  { label: 'Board first', settings: boardFirst },
  { label: 'Compare ranks', settings: { ...boardFirst, flow: 'panels', strip: 'picker', preview: 'zoom' } },
  { label: 'Stacked build', settings: { ...boardFirst, flow: 'stack', rows: 'twoLine', filters: 'stacked', header: 'aligned' } },
  { label: 'Portrait gallery', settings: { ...boardFirst, aeons: 'gallery', header: 'aligned', activity: 'digest' } },
  { label: 'Eight at once', settings: { ...boardFirst, aeons: 'grid', rows: 'twoLine', strip: 'picker', activity: 'twoLine' } },
  { label: 'Wide build', settings: { ...boardFirst, preview: 'original', header: 'aligned', activity: 'twoLine' } },
] as const satisfies ReadonlyArray<{ label: string, settings: LeaderboardTrials }>

export const TrialSettingsContext = createContext<LeaderboardTrials>(originalTrials)
export const TrialOpenBuildContext = createContext<() => void>(() => {})
export const useLeaderboardTrials = () => useContext(TrialSettingsContext)
export const useOpenTrialBuild = () => useContext(TrialOpenBuildContext)
