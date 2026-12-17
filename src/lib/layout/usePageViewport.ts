import { AppPages } from 'lib/tabs/navigation/constants'
import { useLayoutEffect } from 'react'

// Pages with phone layouts. Phones lay these out at the device width.
const PHONE_LAYOUT_PAGES: ReadonlySet<AppPages> = new Set([
  AppPages.HOME,
  AppPages.SHOWCASE,
  AppPages.LEADERBOARD,
  AppPages.CALCULATORS,
  AppPages.WARP,
])

const DEVICE_WIDTH_VIEWPORT = 'width=device-width, initial-scale=1'
// The layout width mobile browsers use when a page declares no viewport. Every other page keeps it, so phones show
// the whole desktop layout zoomed out and pinch zoom reaches all of it.
const DESKTOP_VIEWPORT = 'width=980'

/** Points the viewport meta tag at the active page's layout. Desktop browsers ignore the tag. */
export function usePageViewport(page: AppPages) {
  useLayoutEffect(() => {
    const viewport = document.querySelector('meta[name="viewport"]')
    viewport?.setAttribute('content', PHONE_LAYOUT_PAGES.has(page) ? DEVICE_WIDTH_VIEWPORT : DESKTOP_VIEWPORT)
  }, [page])
}
