import type { CSSProperties } from 'react'

/**
 * Safe crop rectangles inside the 2048px eidolon art textures (`textures/{id}/{id}_Rank_{n}.webp`).
 * Each rectangle lies fully inside the painted area, so any crop within it never shows the transparent border.
 * Values are percentages of the source image, and the character picks its image via `scoringMetadata.eidolonImage`.
 */
type EidolonCropConfig = {
  cxPct: number,
  cyPct: number,
  wPct: number,
  hPct: number,
}

export const DEFAULT_EIDOLON_IMAGE = 4

const EIDOLON_CROP_BY_IMAGE: Record<number, EidolonCropConfig> = {
  3: { cxPct: 59.11, cyPct: 50.96, wPct: 41.93, hPct: 51.60 },
  4: { cxPct: 51.17, cyPct: 51.12, wPct: 49.48, hPct: 60.90 },
  6: { cxPct: 49.48, cyPct: 52.56, wPct: 42.45, hPct: 52.24 },
}

export function getEidolonCrop(eidolonImage: number): EidolonCropConfig {
  return EIDOLON_CROP_BY_IMAGE[eidolonImage] ?? EIDOLON_CROP_BY_IMAGE[DEFAULT_EIDOLON_IMAGE]
}

/**
 * Sizes and positions an absolutely positioned eidolon image so the safe rectangle exactly fills its frame.
 * Designed for the leaderboard portrait frame (about 200 x 248, the safe rectangle's own shape), whose rounded
 * top-left and bottom-right corners hide where the rectangle meets the painted edge.
 * 100 * 100 converts "show X% of image" to the CSS percentage needed to size the image.
 */
export function getEidolonCropStyle(config: EidolonCropConfig): CSSProperties {
  return {
    width: `${(100 * 100 / config.wPct).toFixed(1)}%`,
    height: `${(100 * 100 / config.hPct).toFixed(1)}%`,
    left: `${((0.5 - config.cxPct / config.wPct) * 100).toFixed(1)}%`,
    top: `${((0.5 - config.cyPct / config.hPct) * 100).toFixed(1)}%`,
  }
}
