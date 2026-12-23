// Global
export const iconSize = 22
export const defaultPadding = 11

export const DISCORD_INVITE_URL = 'https://discord.gg/fribbels'

// CharacterPreview — 5:4 1100×880, screenshot 2200×1760 (dpr 2)
export const defaultGap = 8
export const relicCardW = 207
export const relicCardH = 288
export const middleColumnWidth = 240
export const cardBorderRadius = 6
export const parentH = relicCardH * 3 + defaultGap * 2
export const parentW = relicCardW * 2 + defaultGap // portrait width (symmetric with relics)
export const cardTotalW = parentW + defaultGap + middleColumnWidth + defaultGap + parentW
// The smallest scale at which the card's text stays readable. Detail zoom draws at least this large (useCardZoom).
export const cardDetailScale = 0.8
export const cardStatsCenter = parentW + defaultGap + middleColumnWidth / 2

export const newLcMargin = 8
export const newLcHeight = 150
export const portraitInnerW = 950

// ShowcaseBuildAnalysis.module.css sets this variable in its compact layout.
export const SHOWCASE_ANALYSIS_HEADING_SIZE = 'var(--showcase-analysis-heading-size, var(--mantine-font-size-lg))'

// Separator styling
export const separatorColor = 'rgba(255, 255, 255, 0.125)'

// Single-line text clipping for inputs/pills
export const ellipsisTextStyle: React.CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }

// Recharts tooltip styling
export const RECHARTS_TOOLTIP_WRAPPER_STYLE: React.CSSProperties = {
  transition: 'opacity 0.15s ease-out',
  pointerEvents: 'none',
}

// Characters tab layout: both panels share this width so the tab bar does not resize when switching
export const CHARACTERS_TAB_WIDTH = 1593

// Relics tab layout
export const RELICS_TAB_WIDTH = 1460
const DIVIDER_WIDTH = 4
export const INSIGHTS_PANEL_WIDTH = RELICS_TAB_WIDTH - relicCardW - defaultGap * 2 - DIVIDER_WIDTH * 2 - 1
