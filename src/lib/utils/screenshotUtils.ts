/**
 * Screenshot Utilities for Character Card Capture
 *
 * Uses `@zumer/snapdom` for DOM-to-image capture with iOS Safari workarounds.
 *
 * ## Architecture Overview
 *
 * The character card has two visual layers:
 * 1. **Background layer** (`data-portrait-bg`): Blurred portrait as <img> with filter
 * 2. **Portrait layer** (`data-portrait-inject`): Either spine animation (L2D-on) or static image (L2D-off)
 *
 * ## iOS Safari Issues & Solutions
 *
 * ### Problem 1: CSS background-image in foreignObject
 * iOS Safari/WebKit has bugs rendering CSS background-image inside SVG foreignObject
 * (which snapdom uses internally). The background either doesn't render or has decode races.
 *
 * **Solution**: ShowcaseBackgroundBlur now uses an actual <img> element instead of CSS
 * background-image. Filter is applied directly to the img (not a parent wrapper) because
 * Safari sometimes fails to paint filtered imgs when the filter is on a parent element.
 *
 * ### Problem 2: Spine canvas capture shows animated frame / blank
 * When L2D is enabled, the portrait is a spine canvas animation. Snapdom converts canvas
 * elements to PNG images, but this captures whatever frame is currently showing (animated pose).
 * Additionally, spine canvases use `preserveDrawingBuffer: false` for performance, so pixels
 * are cleared after presentation - snapdom may capture a blank canvas.
 *
 * **Solution**: For L2D-on mode, pre-fetch the static portrait image as a data URL, then
 * hide the spine wrapper and inject the static <img> in its place. We use data URLs (not
 * external URLs) to avoid iOS decode race conditions.
 *
 * ### Problem 3: Injected imgs don't render correctly in clones
 * When we inject portrait imgs into the live DOM before snapdom runs, they often don't
 * render correctly in the final capture. Issues include:
 * - `height: auto` doesn't work (clone img has 0 computed height - snapdom's offscreen
 *   clone doesn't compute layout)
 * - External URLs have decode race conditions on iOS
 * - Snapdom may not properly embed the img data
 *
 * **Solution**: Pre-fetch the portrait as a data URL with explicit dimensions calculated
 * from natural size. Set both width AND height explicitly on the injected img.
 *
 * ### Problem 4: L2D-off mode uses LoadingBlurredImage component
 * When L2D is disabled, the portrait is a React-rendered `<img>` inside `data-portrait-foreground`.
 * This renders correctly without intervention.
 *
 * **Solution**: Only apply portrait injection for L2D-on (spine) containers. Leave L2D-off
 * containers alone so LoadingBlurredImage renders naturally.
 *
 * ### Problem 5: Mobile background disappears when zoomed
 * Mobile browsers (Safari + Chrome) aggressively cull off-screen content to save GPU resources.
 * With a blur filter applied, the browser miscalculates the visible area and culls the element
 * even when partially visible.
 *
 * **Solution**: `transform: translateZ(0)` on the background img forces a dedicated GPU
 * compositing layer that won't be culled. (See ShowcaseBackgroundBlur in CharacterPreview.tsx)
 *
 * ## Data Attributes Used
 *
 * - `data-portrait-bg`: The background blur layer div (now contains <img>, not CSS background)
 * - `data-portrait-inject`: The portrait container (has positioning data attributes)
 * - `data-portrait-spine`: Wrapper around spine canvas (L2D-on only) - hidden during capture
 * - `data-portrait-foreground`: Wrapper around LoadingBlurredImage (L2D-off only)
 * - `data-portrait-url/left/top/width`: Default portrait positioning data on container
 * - `data-fallback-src`: Same-origin fallback URL on cross-origin custom portrait images.
 *   Set on the background blur `<img>` and the custom portrait wrapper `<div>`.
 *   Used by buildImageDataUriCache for the blur layer and by prepareLiveDomForCapture
 *   to detect custom portrait containers that need injection.
 * - `data-screenshot-tile`: An element of a ScreenshotLayout.TILED target that is captured
 *   on its own (team showcase grid cells).
 *
 * ## Capture Flow
 *
 * 1. Once for the whole target: load fonts, pre-cache, build image data URI and pre-baked blur caches
 * 2. For L2D/cross-origin containers: hide un-capturable element, inject static portrait as data URL
 * 3. snapdom() capture with retry loop (up to 3x, break when blob > 1.5MB)
 * 4. Restore live DOM (unhide spine, remove injected img)
 * 5. Tiled layout only: repeat 2-4 per tile and draw each tile onto one canvas
 * 6. Hand blob to download / Web Share / clipboard
 *
 * ## Mobile-specific Handling
 *
 * - Web Share API for clipboard action on mobile (clipboard.write not supported)
 *
 * ## Historical Notes (things we tried)
 *
 * These are documented to prevent re-investigation of the same issues:
 *
 * - **afterClone modifications**: Didn't work reliably on iOS Safari - modifications made in
 *   afterClone hook weren't included in the final SVG foreignObject render due to timing issues.
 *   Solution: Modify live DOM before capture instead.
 *
 * - **Cache-busting URLs for restore**: When restoring CSS background-image, iOS would evict
 *   decoded images under memory pressure during snapdom's rasterization. Setting the exact same
 *   URL didn't force re-decode. Solution: Use `#r=${Date.now()}` fragment to change cache key.
 *   (No longer needed since we switched to <img> element)
 *
 * - **Filter toggle for re-composite**: Mobile browsers didn't properly re-render blur filter
 *   after backgroundImage change. Solution: Toggle filter off, force reflow with offsetHeight,
 *   toggle filter back. (No longer needed since we use <img> with translateZ(0))
 *
 * - **Safari XMLSerializer quirk**: Safari's XMLSerializer reads style from element.getAttribute('style')
 *   not element.style properties. When injecting imgs for clone, use setAttribute for styles.
 *
 * - **snapdom safariWarmupAttempts**: Snapdom's iOS warmup loop mutates live element's inline
 *   styles concurrently with our restore, causing style-recalc flushes that could drop our
 *   restore. Setting safariWarmupAttempts: 0 disabled this. (Removed - no longer needed)
 */

import {
  preCache,
  snapdom,
  type SnapdomPlugin,
} from '@zumer/snapdom'
import i18next from 'i18next'
import {
  cardTotalW,
  parentH,
} from 'lib/constants/constantsUi'
import { Message } from 'lib/interactions/message.js'

const FETCH_TIMEOUT_MS = 8000
const SCREENSHOT_MIME_TYPE = 'image/png'
const SCREENSHOT_EXPORT_DPR = 2
const PREBAKE_MAX_DIMENSION = Math.max(cardTotalW, parentH) * SCREENSHOT_EXPORT_DPR
const MAX_CAPTURE_ATTEMPTS = 3
const CAPTURE_ATTEMPT_TIMEOUT_MS = 8000
// A capture smaller than this usually rendered without some of its images, so it is retried
const COMPLETE_CAPTURE_MIN_BYTES = 1_500_000

/** Marks the elements of a tiled capture. Each one is captured on its own and drawn at its layout position. */
const SCREENSHOT_TILE_SELECTOR = '[data-screenshot-tile]'

export type ScreenshotSize = { width: number, height: number }
export enum ScreenshotAction {
  Clipboard = 'clipboard',
  Download = 'download',
}

export enum ScreenshotLayout {
  /** The element is captured as one image. */
  SINGLE = 'single',
  /**
   * Each SCREENSHOT_TILE_SELECTOR element inside the target is captured separately, then composed over the
   * target's background color. Keeps every capture at single-card size: when several cards were rasterized
   * as one oversized SVG, some browsers drew one card's output in place of another's.
   */
  TILED = 'tiled',
}

interface CaptureResources {
  corsFailed: Set<string>
  plugins: SnapdomPlugin[]
}

interface CaptureResult {
  canvas: HTMLCanvasElement
  blob: Blob
}

const DEFAULT_SCREENSHOT_SIZE: ScreenshotSize = { width: cardTotalW, height: parentH }

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

function isMobileOrSafari(): boolean {
  const userAgent = navigator.userAgent
  const isMobile = /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|WPDesktop|BlackBerry/i.test(userAgent)
  const isSafari = /^((?!chrome|android).)*safari/i.test(userAgent)
  return isMobile || isSafari
}

/**
 * Prepares the live DOM for screenshot capture by replacing un-capturable portrait
 * elements with static images that snapdom can serialize.
 *
 * Handles two cases for `[data-portrait-inject]` containers:
 * - **Spine/L2D** (`[data-portrait-spine]`): canvas uses preserveDrawingBuffer:false,
 *   so snapdom captures a blank frame. Hides spine, injects static portrait.
 * - **Cross-origin custom portrait** (`[data-fallback-src]`): external images from
 *   servers without CORS headers can't be fetched/inlined by snapdom. Hides the custom
 *   portrait and injects the default character portrait with charCenter positioning.
 *
 * Returns a restore function that undoes all changes in reverse order.
 */
async function prepareLiveDomForCapture(root: HTMLElement, corsFailed: Set<string>): Promise<() => void> {
  const restoreActions: Array<() => void> = []
  const loadPromises: Promise<void>[] = []

  const containers = Array.from(root.querySelectorAll<HTMLElement>('[data-portrait-inject]'))

  for (const container of containers) {
    const url = container.dataset.portraitUrl
    const left = container.dataset.portraitLeft
    const top = container.dataset.portraitTop
    const width = container.dataset.portraitWidth
    if (!url || !left || !top || !width) continue

    const spineWrapper = container.querySelector<HTMLElement>('[data-portrait-spine]')
    const customPortraitWrapper = container.querySelector<HTMLElement>('[data-fallback-src]')

    // Default portrait without L2D — renders natively via LoadingBlurredImage, skip
    if (!spineWrapper && !customPortraitWrapper) continue

    let elementToHide: HTMLElement

    if (spineWrapper) {
      elementToHide = spineWrapper
    } else {
      // Custom portrait: skip injection if buildImageDataUriCache already fetched it successfully
      const customImgUrl = customPortraitWrapper!.querySelector<HTMLImageElement>('img')?.src
      if (customImgUrl && !corsFailed.has(customImgUrl)) continue
      elementToHide = customPortraitWrapper!
    }

    const originalDisplay = elementToHide.style.display
    elementToHide.style.display = 'none'
    restoreActions.push(() => {
      if (elementToHide.isConnected) elementToHide.style.display = originalDisplay
    })

    try {
      const response = await withTimeout(fetch(url), FETCH_TIMEOUT_MS)
      const blob = await response.blob()
      const dataUrl = await blobToDataUrl(blob)

      // Probe natural dimensions - explicit height required (height:auto = 0 in clones)
      const probe = new Image()
      const dims = await new Promise<{ w: number, h: number }>((resolve) => {
        probe.onload = () => resolve({ w: probe.naturalWidth, h: probe.naturalHeight })
        probe.onerror = () => resolve({ w: 1, h: 1 })
        probe.src = dataUrl
      })

      const w = parseFloat(width)
      const h = w * (dims.h / dims.w)

      // Inject visible portrait img with correct charCenter-based positioning
      const img = new Image()
      img.src = dataUrl
      img.style.position = 'absolute'
      img.style.left = `${left}px`
      img.style.top = `${top}px`
      img.style.width = `${w}px`
      img.style.height = `${h}px`
      img.style.zIndex = '1'

      loadPromises.push(
        new Promise<void>((resolve) => {
          img.onload = async () => {
            if (typeof img.decode === 'function') await img.decode().catch(() => {})
            resolve()
          }
          img.onerror = () => resolve()
        }),
      )

      container.appendChild(img)
      restoreActions.push(() => {
        if (img.isConnected) img.remove()
      })
    } catch {
      // Fetch failed - element hide restore already registered, UI will recover
    }
  }

  // Wait for images with timeout so we don't hang the capture
  await withTimeout(Promise.all(loadPromises), 4000).catch(() => {})

  // Return restore function - executes in reverse order for proper cleanup
  return () => {
    for (let i = restoreActions.length - 1; i >= 0; i--) {
      try {
        restoreActions[i]()
      } catch { /* best-effort */ }
    }
  }
}

/**
 * Resolves a data URI for a cross-origin image that tainted the canvas.
 * Tries fetch (works when the server sends CORS headers), then falls back
 * to the same-origin URL from data-fallback-src.
 */
async function resolveTaintedImage(
  img: HTMLImageElement,
  cache: Map<string, string>,
): Promise<{ dataUrl: string } | { corsFailed: true }> {
  try {
    const blob = await withTimeout(fetch(img.src), FETCH_TIMEOUT_MS).then((r) => r.blob())
    return { dataUrl: await blobToDataUrl(blob) }
  } catch { /* CORS fetch failed */ }

  const fallbackUrl = img.dataset.fallbackSrc
    ?? img.closest<HTMLElement>('[data-fallback-src]')?.dataset.fallbackSrc

  if (fallbackUrl && cache.has(fallbackUrl)) {
    return { dataUrl: cache.get(fallbackUrl)! }
  }

  if (fallbackUrl) {
    try {
      const fallbackImg = new Image()
      await withTimeout(
        new Promise<void>((resolve) => {
          fallbackImg.onload = () => resolve()
          fallbackImg.onerror = () => resolve()
          fallbackImg.src = fallbackUrl
        }),
        FETCH_TIMEOUT_MS,
      )
      if (fallbackImg.naturalWidth) {
        const c = document.createElement('canvas')
        const cx = c.getContext('2d')!
        c.width = fallbackImg.naturalWidth
        c.height = fallbackImg.naturalHeight
        cx.drawImage(fallbackImg, 0, 0)
        return { dataUrl: c.toDataURL() }
      }
    } catch { /* best-effort */ }
  }

  return { corsFailed: true }
}

/** Convert loaded images to data URIs so snapdom doesn't re-fetch them.
 *  For cross-origin images that taint the canvas, tries fetch() then a
 *  same-origin fallback from data-fallback-src. Tainted images are resolved
 *  in parallel to avoid sequential timeout delays.
 *  Returns the cache and a set of URLs that failed CORS — used by
 *  prepareLiveDomForCapture to decide whether to inject the default portrait. */
async function buildImageDataUriCache(root: Element): Promise<{ cache: Map<string, string>, corsFailed: Set<string> }> {
  const cache = new Map<string, string>()
  const corsFailed = new Set<string>()
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return { cache, corsFailed }

  const taintedWork: Array<{ src: string, promise: Promise<{ dataUrl: string } | { corsFailed: true }> }> = []

  for (const img of root.querySelectorAll<HTMLImageElement>('img')) {
    if (!img.complete || !img.naturalWidth || img.src.startsWith('data:') || cache.has(img.src)) continue
    try {
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      ctx.drawImage(img, 0, 0)
      cache.set(img.src, canvas.toDataURL())
    } catch {
      taintedWork.push({ src: img.src, promise: resolveTaintedImage(img, cache) })
    }
  }

  const results = await Promise.allSettled(taintedWork.map((w) => w.promise))
  for (let i = 0; i < results.length; i++) {
    const result = results[i]
    if (result.status !== 'fulfilled') continue
    const value = result.value
    if ('dataUrl' in value) {
      cache.set(taintedWork[i].src, value.dataUrl)
    } else {
      corsFailed.add(taintedWork[i].src)
    }
  }

  return { cache, corsFailed }
}

/** Snapdom plugin that replaces img srcs on the clone with pre-built data URIs. */
function buildImageInliningPlugin(cache: Map<string, string>): SnapdomPlugin {
  return {
    name: 'image-inlining',
    afterClone({ clone }) {
      if (!clone) return
      for (const img of clone.querySelectorAll<HTMLImageElement>('img')) {
        const dataUrl = cache.get(img.src)
        if (dataUrl) img.src = dataUrl
      }
    },
  }
}

function supportsCanvasFilter(ctx: CanvasRenderingContext2D): boolean {
  if (!('filter' in ctx)) return false
  ctx.filter = 'none'
  ctx.filter = 'blur(1px)'
  return ctx.filter === 'blur(1px)'
}

function getImageLayoutSize(img: HTMLImageElement): { width: number, height: number } {
  const style = getComputedStyle(img)
  const computedWidth = parseFloat(style.width)
  const computedHeight = parseFloat(style.height)

  return {
    width: Number.isFinite(computedWidth) && computedWidth > 0 ? computedWidth : img.offsetWidth,
    height: Number.isFinite(computedHeight) && computedHeight > 0 ? computedHeight : img.offsetHeight,
  }
}

function calculatePreBakedBlurGeometry({
  naturalWidth,
  naturalHeight,
  renderedWidth,
  renderedHeight,
  cssBlur,
  objectFit,
}: {
  naturalWidth: number,
  naturalHeight: number,
  renderedWidth: number,
  renderedHeight: number,
  cssBlur: number,
  objectFit: string,
}): { width: number, height: number, blur: number } | null {
  if (
    naturalWidth <= 0
    || naturalHeight <= 0
    || renderedWidth <= 0
    || renderedHeight <= 0
    || cssBlur <= 0
  ) {
    return null
  }

  const coverScale = objectFit === 'cover'
    ? Math.max(renderedWidth / naturalWidth, renderedHeight / naturalHeight)
    : renderedWidth / naturalWidth
  const renderedImageWidth = naturalWidth * coverScale
  const targetScale = Math.min(
    1,
    (renderedImageWidth * SCREENSHOT_EXPORT_DPR) / naturalWidth,
    PREBAKE_MAX_DIMENSION / naturalWidth,
    PREBAKE_MAX_DIMENSION / naturalHeight,
  )
  const width = Math.max(1, Math.round(naturalWidth * targetScale))
  const height = Math.max(1, Math.round(naturalHeight * targetScale))
  const displayScale = objectFit === 'cover'
    ? Math.max(renderedWidth / width, renderedHeight / height)
    : renderedWidth / width

  if (!Number.isFinite(displayScale) || displayScale <= 0) return null

  return {
    width,
    height,
    blur: cssBlur / displayScale,
  }
}

async function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  const img = new Image()
  img.decoding = 'async'

  await withTimeout(
    new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('Failed to load image for blur prebake'))
      img.src = src
    }),
    FETCH_TIMEOUT_MS,
  ).catch(() => {})

  if (!img.complete || !img.naturalWidth || !img.naturalHeight) return null
  if (typeof img.decode === 'function') {
    await img.decode().catch(() => {})
  }
  return img
}

/**
 * Pre-renders portrait background images with blur baked into the pixels.
 * Keeps the bitmap in source-image coordinates so the clone can preserve the
 * live image's positioning/cropping styles.
 */
async function buildPreBakedBlurCache(
  root: HTMLElement,
  imageCache: Map<string, string>,
): Promise<Map<string, string>> {
  const blurCache = new Map<string, string>()
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx || !supportsCanvasFilter(ctx)) return blurCache

  for (const img of root.querySelectorAll<HTMLImageElement>('[data-portrait-bg] img')) {
    const filterStyle = img.style.filter || ''
    const blurMatch = filterStyle.match(/blur\(\s*([\d.]+)px\s*\)/)
    if (!blurMatch) continue
    const cssBlur = parseFloat(blurMatch[1])
    if (!cssBlur || !Number.isFinite(cssBlur)) continue

    const src = imageCache.get(img.src) || img.src
    // Use layout-space dimensions so display-only ancestor transforms do not reduce export quality.
    const layoutSize = getImageLayoutSize(img)
    if (!layoutSize.width || !layoutSize.height) continue

    const canvasImage = await loadCanvasImage(src)
    if (!canvasImage) continue

    const geometry = calculatePreBakedBlurGeometry({
      naturalWidth: canvasImage.naturalWidth,
      naturalHeight: canvasImage.naturalHeight,
      renderedWidth: layoutSize.width,
      renderedHeight: layoutSize.height,
      cssBlur,
      objectFit: img.style.objectFit,
    })
    if (!geometry) continue

    canvas.width = geometry.width
    canvas.height = geometry.height

    ctx.save()
    ctx.clearRect(0, 0, geometry.width, geometry.height)
    ctx.filter = `blur(${geometry.blur.toFixed(1)}px)`
    ctx.drawImage(canvasImage, 0, 0, geometry.width, geometry.height)
    ctx.restore()
    try {
      const blurredDataUri = canvas.toDataURL('image/jpeg', 0.85)
      blurCache.set(img.src, blurredDataUri)
      const cachedDataUri = imageCache.get(img.src)
      if (cachedDataUri) blurCache.set(cachedDataUri, blurredDataUri)
    } catch { /* tainted canvas — skip */ }
  }

  return blurCache
}

function buildPreBakedBlurPlugin(blurCache: Map<string, string>): SnapdomPlugin {
  return {
    name: 'prebaked-blur',
    afterClone({ clone }) {
      if (!blurCache.size || !clone) return
      for (const img of clone.querySelectorAll<HTMLImageElement>('[data-portrait-bg] img')) {
        const preblurred = blurCache.get(img.src) || blurCache.get(img.getAttribute('src') || '')
        if (!preblurred) continue

        img.setAttribute('src', preblurred)
        img.src = preblurred

        const styleAttr = img.getAttribute('style') || ''
        img.setAttribute('style', styleAttr.replace(/blur\(\s*[\d.]+px\s*\)/g, 'blur(0px)'))
      }
    },
  }
}

const hideHoverButtonsPlugin: SnapdomPlugin = {
  name: 'hide-hover-buttons',
  afterClone({ clone }) {
    if (!clone) return
    for (const btn of clone.querySelectorAll<HTMLElement>('.character-build-portrait-button')) {
      btn.style.display = 'none'
    }
  },
}

/** Fallback: boost blur in the clone when pre-bake is unavailable. */
function buildBlurMultiplierPlugin(blurMultiplier: number): SnapdomPlugin {
  return {
    name: 'screenshot-blur-scale',
    afterClone({ clone }) {
      if (blurMultiplier <= 1 || !clone) return
      for (const img of clone.querySelectorAll<HTMLElement>('[data-portrait-bg] img')) {
        const styleAttr = img.getAttribute('style') || ''
        const newStyle = styleAttr.replace(
          /blur\(\s*([\d.]+)px\s*\)/g,
          (_, blurVal) => `blur(${(parseFloat(blurVal) * blurMultiplier).toFixed(1)}px)`,
        )
        if (newStyle !== styleAttr) {
          img.setAttribute('style', newStyle)
        }
      }
    },
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Screenshot attempt timed out after ${ms}ms`)), ms)
    promise.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (e) => {
        clearTimeout(timer)
        reject(e)
      },
    )
  })
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, SCREENSHOT_MIME_TYPE))
}

/** Builds everything a capture needs once for the whole target, so tiles of one screenshot share it. */
async function prepareCaptureResources(root: HTMLElement): Promise<CaptureResources> {
  await Promise.all([
    document.fonts.load('400 1em "Maven Pro"'),
    document.fonts.load('500 1em "Maven Pro"'),
  ]).catch(() => {/* best-effort */})

  try {
    await preCache(root)
  } catch { /* best-effort */ }
  const { cache: imageCache, corsFailed } = await buildImageDataUriCache(root)

  const blurCache = await buildPreBakedBlurCache(root, imageCache).catch(() => new Map<string, string>())

  const blurPlugin = blurCache.size
    ? buildPreBakedBlurPlugin(blurCache)
    : buildBlurMultiplierPlugin(SCREENSHOT_EXPORT_DPR)

  return {
    corsFailed,
    plugins: [
      buildImageInliningPlugin(imageCache),
      blurPlugin,
      hideHoverButtonsPlugin,
    ],
  }
}

/** Captures one element, retrying while the output looks like it is missing images. */
async function captureElement(
  element: HTMLElement,
  size: ScreenshotSize,
  resources: CaptureResources,
): Promise<CaptureResult> {
  // Without images there is nothing left to load, so a small output is already complete (e.g. an empty team slot)
  const expectsImages = element.querySelector('img') != null

  let result: CaptureResult | null = null
  let lastError: unknown = null
  for (let i = 0; i < MAX_CAPTURE_ATTEMPTS; i++) {
    let restoreLiveDom: (() => void) | null = null
    try {
      restoreLiveDom = await prepareLiveDomForCapture(element, resources.corsFailed)
      const capture = await withTimeout(
        snapdom(element, {
          scale: 1,
          dpr: SCREENSHOT_EXPORT_DPR,
          width: size.width,
          height: size.height,
          backgroundColor: 'transparent',
          outerShadows: true,
          embedFonts: true,
          fallbackURL: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
          plugins: resources.plugins,
        }),
        CAPTURE_ATTEMPT_TIMEOUT_MS,
      )
      const canvas = await capture.toCanvas()
      const blob = await canvasToBlob(canvas)
      if (blob) {
        result = { canvas, blob }
        if (!expectsImages || blob.size > COMPLETE_CAPTURE_MIN_BYTES) break
      }
    } catch (e) {
      lastError = e
    } finally {
      restoreLiveDom?.()
    }
  }

  if (!result) {
    const msg = lastError instanceof Error ? lastError.message : 'unknown error'
    throw new Error(`Screenshot failed after ${MAX_CAPTURE_ATTEMPTS} attempts: ${msg}`)
  }
  return result
}

function toLayoutScale(renderedSize: number, layoutSize: number): number {
  const scale = renderedSize / layoutSize
  return Number.isFinite(scale) && scale > 0 ? scale : 1
}

/** Offset of a descendant in the container's own layout pixels, undoing any display transform such as scale(). */
function getLayoutOffset(container: HTMLElement, element: HTMLElement): { x: number, y: number } {
  const containerRect = container.getBoundingClientRect()
  const elementRect = element.getBoundingClientRect()
  return {
    x: Math.round((elementRect.left - containerRect.left) / toLayoutScale(containerRect.width, container.offsetWidth)),
    y: Math.round((elementRect.top - containerRect.top) / toLayoutScale(containerRect.height, container.offsetHeight)),
  }
}

/** Captures each tile separately and draws it at its layout position over the container's background. */
async function captureTiledBlob(
  container: HTMLElement,
  size: ScreenshotSize,
  resources: CaptureResources,
): Promise<Blob> {
  const tiles = Array.from(container.querySelectorAll<HTMLElement>(SCREENSHOT_TILE_SELECTOR))
  if (tiles.length === 0) throw new Error(`Tiled screenshot target "${container.id}" has no tiles`)

  // Measured before any capture so layout changes during the captures cannot misalign the tiles
  const placements = tiles.map((tile) => ({
    tile,
    offset: getLayoutOffset(container, tile),
    size: { width: tile.offsetWidth, height: tile.offsetHeight },
  }))

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(size.width * SCREENSHOT_EXPORT_DPR)
  canvas.height = Math.round(size.height * SCREENSHOT_EXPORT_DPR)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Screenshot canvas 2d context unavailable')

  // The container's background is what fills the gaps between tiles
  ctx.fillStyle = getComputedStyle(container).backgroundColor
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Sequential: snapdom keeps shared global capture state between calls
  for (const placement of placements) {
    const { canvas: tileCanvas } = await captureElement(placement.tile, placement.size, resources)
    ctx.drawImage(tileCanvas, placement.offset.x * SCREENSHOT_EXPORT_DPR, placement.offset.y * SCREENSHOT_EXPORT_DPR)
  }

  const blob = await canvasToBlob(canvas)
  if (!blob) throw new Error('Tiled screenshot failed to encode')
  return blob
}

async function captureBlob(element: HTMLElement, size: ScreenshotSize, layout: ScreenshotLayout): Promise<Blob> {
  const resources = await prepareCaptureResources(element)
  switch (layout) {
    case ScreenshotLayout.TILED:
      return captureTiledBlob(element, size, resources)
    case ScreenshotLayout.SINGLE:
      return (await captureElement(element, size, resources)).blob
  }
}

/**
 * Captures a screenshot of the element and either copies to clipboard or downloads.
 *
 * @param elementId - DOM element ID to capture
 * @param action - 'clipboard' uses Web Share API on mobile, clipboard.write on desktop
 * @param characterName - Optional name for the downloaded file
 * @param size - Capture dimensions in CSS pixels, defaults to a single character card
 * @param layout - Whether to capture the element as one image or compose it from its tiles
 *
 * See module-level documentation for details on iOS Safari workarounds.
 */
export async function screenshotElementById(
  elementId: string,
  action: ScreenshotAction,
  characterName?: string | null,
  size: ScreenshotSize = DEFAULT_SCREENSHOT_SIZE,
  layout: ScreenshotLayout = ScreenshotLayout.SINGLE,
): Promise<void> {
  const element = document.getElementById(elementId)
  if (!element) {
    console.warn(`screenshotElementById: element "${elementId}" not found`)
    return
  }

  const mobile = isMobileOrSafari()

  function handleBlob(blob: Blob): void {
    const prefix = characterName || 'Hsr-optimizer'
    const now = new Date()
    const pad = (n: number) => n.toString().padStart(2, '0')
    const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
    const filename = `${prefix}-${date}-${time}.png`

    if (action === ScreenshotAction.Clipboard) {
      if (mobile) {
        const file = new File([blob], filename, { type: blob.type })
        const canShareFiles = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
        if (canShareFiles) {
          navigator.share({ files: [file], title: '', text: '' }).catch((e: unknown) => {
            // Don't show error toast when user cancels the share dialog
            if (e instanceof Error && e.name === 'AbortError') return
            Message.error(i18next.t('charactersTab:ScreenshotMessages.ScreenshotFailed.Default'))
          })
        } else {
          Message.error(i18next.t('charactersTab:ScreenshotMessages.ScreenshotFailed.Default'))
        }
      } else {
        const data = [new ClipboardItem({ [blob.type]: blob })]
        void navigator.clipboard.write(data)
          .then(() => Message.success(i18next.t('charactersTab:ScreenshotMessages.ScreenshotSuccess')))
          .catch((e) => {
            if (e instanceof DOMException && e.name === 'NotAllowedError') {
              Message.error(i18next.t('charactersTab:ScreenshotMessages.ScreenshotFailed.NotAllowed'))
            } else {
              Message.error(i18next.t('charactersTab:ScreenshotMessages.ScreenshotFailed.Default'))
            }
            console.error(e)
          })
      }
    }

    if (action === ScreenshotAction.Download) {
      const fileUrl = window.URL.createObjectURL(blob)
      const anchorElement = document.createElement('a')
      anchorElement.href = fileUrl
      anchorElement.download = filename
      anchorElement.style.display = 'none'
      document.body.appendChild(anchorElement)
      anchorElement.click()
      anchorElement.remove()
      window.URL.revokeObjectURL(fileUrl)
      Message.success(i18next.t('charactersTab:ScreenshotMessages.DownloadSuccess'))
    }
  }

  let blob
  try {
    blob = await captureBlob(element, size, layout)
  } catch (e) {
    Message.error(i18next.t('charactersTab:ScreenshotMessages.ScreenshotFailed.Default'))
    console.error(e)
    return
  }
  handleBlob(blob)
}
