/**
 * Screenshot Utilities for Character Card Capture
 *
 * Uses `@zumer/snapdom` for DOM-to-image capture with iOS Safari workarounds.
 * The snapdom patch caches standard CSS property names and per-capture stylesheet checks,
 * and skips unused CSS counter setup. Re-check patches/@zumer+snapdom+2.12.0.patch on upgrade.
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
 * 3. Capture each target with snapdom, then restore the live DOM
 * 4. Encode PNGs while capturing the next target; allow at most 3 attempts per target
 * 5. Tiled layout only: draw each successfully encoded attempt onto one canvas, then encode the composite PNG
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
 * - **Safari XMLSerializer quirk**: Safari's XMLSerializer reads style from element.getAttribute('style')
 *   not element.style properties. When injecting imgs for clone, use setAttribute for styles.
 */

import {
  preCache,
  snapdom,
  type SnapdomPlugin,
} from '@zumer/snapdom'
import i18next from 'i18next'
import { alignRollStripesForCapture } from 'lib/characterPreview/scoring/rollStripeGeometry'
import {
  cardTotalW,
  parentH,
} from 'lib/constants/constantsUi'
import { Message } from 'lib/interactions/message.js'
import { encodePng } from 'lib/utils/pngEncoder'

const FETCH_TIMEOUT_MS = 8000
const SCREENSHOT_EXPORT_DPR = 2
const PREBAKE_MAX_DIMENSION = Math.max(cardTotalW, parentH) * SCREENSHOT_EXPORT_DPR
// Bake heavy blurs at a lower resolution to avoid processing detail the blur removes.
const PREBAKE_MAX_BLUR_PX = 10
const BAKED_BLUR_CACHE_LIMIT = 32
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
      const dataUrl = await fetchOriginalAsDataUrl(url)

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

/** Reuses the original image file from the HTTP cache when available, avoiding a larger PNG re-encode. */
async function fetchOriginalAsDataUrl(src: string): Promise<string> {
  const response = await withTimeout(fetch(src, { cache: 'force-cache' }), FETCH_TIMEOUT_MS)
  if (!response.ok) throw new Error(`Image fetch failed with status ${response.status}`)
  return blobToDataUrl(await response.blob())
}

/** Re-encodes the decoded image as PNG. Throws when a cross-origin image has tainted the canvas. */
function encodeLoadedImage(img: HTMLImageElement): string {
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  canvas.getContext('2d')!.drawImage(img, 0, 0)
  return canvas.toDataURL()
}

/** Loads the same-origin replacement from data-fallback-src for a cross-origin image that could not be read. */
async function resolveFallbackImage(img: HTMLImageElement): Promise<string | null> {
  const fallbackUrl = img.dataset.fallbackSrc
    ?? img.closest<HTMLElement>('[data-fallback-src]')?.dataset.fallbackSrc
  if (!fallbackUrl) return null

  try {
    return await fetchOriginalAsDataUrl(fallbackUrl)
  } catch {
    return null
  }
}

/** Returns null when the image is cross-origin, unreadable, and has no usable fallback. */
async function resolveImageDataUri(img: HTMLImageElement): Promise<string | null> {
  try {
    return await fetchOriginalAsDataUrl(img.src)
  } catch { /* cross-origin without CORS headers, or the request failed */ }

  try {
    return encodeLoadedImage(img)
  } catch { /* tainted canvas */ }

  return resolveFallbackImage(img)
}

/** Inlines loaded images in parallel and tracks unreadable images that need a default portrait. */
async function buildImageDataUriCache(root: Element): Promise<{ cache: Map<string, string>, corsFailed: Set<string> }> {
  const cache = new Map<string, string>()
  const corsFailed = new Set<string>()

  const imagesBySrc = new Map<string, HTMLImageElement>()
  for (const img of root.querySelectorAll<HTMLImageElement>('img')) {
    if (!img.complete || !img.naturalWidth || img.src.startsWith('data:') || imagesBySrc.has(img.src)) continue
    imagesBySrc.set(img.src, img)
  }

  await Promise.all(Array.from(imagesBySrc, async ([src, img]) => {
    const dataUrl = await resolveImageDataUri(img)
    if (dataUrl) {
      cache.set(src, dataUrl)
    } else {
      corsFailed.add(src)
    }
  }))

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
}): PreBakedBlurGeometry | null {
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
  const resolutionScale = Math.min(
    1,
    coverScale * SCREENSHOT_EXPORT_DPR,
    PREBAKE_MAX_DIMENSION / naturalWidth,
    PREBAKE_MAX_DIMENSION / naturalHeight,
  )
  // Lower the resolution further when the blur would exceed the useful detail in the baked image.
  const scaledBlur = cssBlur * resolutionScale / coverScale
  const targetScale = resolutionScale * Math.min(1, PREBAKE_MAX_BLUR_PX / scaledBlur)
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

/** A loaded image that can be drawn onto a canvas without tainting it. */
function isReadableLoadedImage(img: HTMLImageElement): boolean {
  if (!img.complete || !img.naturalWidth || !img.naturalHeight) return false
  return img.src.startsWith('data:') || new URL(img.src, location.href).origin === location.origin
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

interface PreBakedBlurGeometry {
  width: number
  height: number
  blur: number
}

interface BlurSource {
  image: CanvasImageSource
  geometry: PreBakedBlurGeometry
}

/**
 * Decodes at the bake size when the original dimensions are known, avoiding a full-size canvas draw.
 */
async function decodeBlurSource(
  img: HTMLImageElement,
  dataUri: string,
  geometryFor: (naturalWidth: number, naturalHeight: number) => PreBakedBlurGeometry | null,
): Promise<BlurSource | null> {
  const blob = await (await fetch(dataUri)).blob()
  // Readable page images have the same dimensions as the cached file; fallback images may differ.
  if (isReadableLoadedImage(img)) {
    const geometry = geometryFor(img.naturalWidth, img.naturalHeight)
    if (!geometry) return null
    const image = await createImageBitmap(blob, {
      resizeWidth: geometry.width,
      resizeHeight: geometry.height,
      resizeQuality: 'high',
    })
    return { image, geometry }
  }
  const image = await createImageBitmap(blob)
  const geometry = geometryFor(image.width, image.height)
  if (!geometry) {
    image.close()
    return null
  }
  return { image, geometry }
}

/** Prefers bitmap decoding, with a loaded image as the browser fallback. */
async function loadBlurSource(
  img: HTMLImageElement,
  dataUri: string | undefined,
  geometryFor: (naturalWidth: number, naturalHeight: number) => PreBakedBlurGeometry | null,
): Promise<BlurSource | null> {
  if (dataUri && typeof createImageBitmap === 'function') {
    try {
      return await decodeBlurSource(img, dataUri, geometryFor)
    } catch { /* fall through to the main-thread decode */ }
  }
  // Reload cross-origin images from the data URI to keep the canvas readable.
  const image = isReadableLoadedImage(img) ? img : await loadCanvasImage(dataUri || img.src)
  if (!image) return null
  const geometry = geometryFor(image.naturalWidth, image.naturalHeight)
  return geometry ? { image, geometry } : null
}

// Reuse built-in portrait blurs across screenshots to skip decoding them again.
const bakedBlurs = new Map<string, string>()

function rememberBakedBlur(bakeKey: string, blurredDataUri: string): void {
  bakedBlurs.set(bakeKey, blurredDataUri)
  if (bakedBlurs.size <= BAKED_BLUR_CACHE_LIMIT) return
  const oldest = bakedBlurs.keys().next()
  if (!oldest.done) bakedBlurs.delete(oldest.value)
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

  // The clone may use either the original URL or the inlined data URI.
  const cacheBlurredImage = (img: HTMLImageElement, blurredDataUri: string) => {
    blurCache.set(img.src, blurredDataUri)
    const cachedDataUri = imageCache.get(img.src)
    if (cachedDataUri) blurCache.set(cachedDataUri, blurredDataUri)
  }

  const pending: Promise<{ img: HTMLImageElement, bakeKey: string | null, source: BlurSource | null }>[] = []
  for (const img of root.querySelectorAll<HTMLImageElement>('[data-portrait-bg] img')) {
    const blurMatch = img.style.filter.match(/blur\(\s*([\d.]+)px\s*\)/)
    if (!blurMatch) continue
    const cssBlur = parseFloat(blurMatch[1])
    if (!cssBlur || !Number.isFinite(cssBlur)) continue

    // Use layout-space dimensions so display-only ancestor transforms do not reduce export quality.
    const layoutSize = getImageLayoutSize(img)
    if (!layoutSize.width || !layoutSize.height) continue

    // Custom portraits can resolve to different fallback images between captures.
    const bakeKey = img.dataset.fallbackSrc ? null : `${img.src}|${cssBlur}|${layoutSize.width}x${layoutSize.height}|${img.style.objectFit}`
    const baked = bakeKey ? bakedBlurs.get(bakeKey) : undefined
    if (baked) {
      cacheBlurredImage(img, baked)
      continue
    }

    const geometryFor = (naturalWidth: number, naturalHeight: number) =>
      calculatePreBakedBlurGeometry({
        naturalWidth,
        naturalHeight,
        renderedWidth: layoutSize.width,
        renderedHeight: layoutSize.height,
        cssBlur,
        objectFit: img.style.objectFit,
      })
    // Start all decodes before drawing them onto the shared canvas.
    pending.push(loadBlurSource(img, imageCache.get(img.src), geometryFor).then((source) => ({ img, bakeKey, source })))
  }

  for (const { img, bakeKey, source } of await Promise.all(pending)) {
    if (!source) continue
    const { image, geometry } = source

    canvas.width = geometry.width
    canvas.height = geometry.height

    ctx.save()
    ctx.clearRect(0, 0, geometry.width, geometry.height)
    ctx.filter = `blur(${geometry.blur.toFixed(1)}px)`
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, geometry.width, geometry.height)
    ctx.restore()
    if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) image.close()
    try {
      const blurredDataUri = canvas.toDataURL('image/jpeg', 0.85)
      cacheBlurredImage(img, blurredDataUri)
      if (bakeKey) rememberBakedBlur(bakeKey, blurredDataUri)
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

const alignRollStripesPlugin: SnapdomPlugin = {
  name: 'align-roll-stripes',
  afterClone({ element, clone }) {
    if (clone) alignRollStripesForCapture(element, clone, SCREENSHOT_EXPORT_DPR)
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

/** Builds everything a capture needs once for the whole target, so tiles of one screenshot share it. */
async function prepareCaptureResources(root: HTMLElement): Promise<CaptureResources> {
  await Promise.all([
    document.fonts.load('400 1em "Maven Pro"'),
    document.fonts.load('500 1em "Maven Pro"'),
  ]).catch(() => {/* best-effort */})

  // Pre-cache fonts and styles while preparing images.
  const preCacheDone = preCache(root).catch(() => {/* best-effort */})
  const { cache: imageCache, corsFailed } = await buildImageDataUriCache(root)
  const blurCache = await buildPreBakedBlurCache(root, imageCache).catch(() => new Map<string, string>())
  await preCacheDone

  const blurPlugin = blurCache.size
    ? buildPreBakedBlurPlugin(blurCache)
    : buildBlurMultiplierPlugin(SCREENSHOT_EXPORT_DPR)

  return {
    corsFailed,
    plugins: [
      buildImageInliningPlugin(imageCache),
      blurPlugin,
      hideHoverButtonsPlugin,
      alignRollStripesPlugin,
    ],
  }
}

/** One snapdom capture of the element, rasterized at export resolution. */
async function rasterizeElement(
  element: HTMLElement,
  size: ScreenshotSize,
  resources: CaptureResources,
): Promise<HTMLCanvasElement> {
  const restoreLiveDom = await prepareLiveDomForCapture(element, resources.corsFailed)
  try {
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
    return await capture.toCanvas()
  } finally {
    restoreLiveDom()
  }
}

interface CaptureTarget {
  element: HTMLElement
  size: ScreenshotSize
  /** Draws a successfully encoded attempt, replacing any earlier successful attempt. */
  onEncoded?: (canvas: HTMLCanvasElement) => void
}

/**
 * Captures targets in order while PNG encoding overlaps the next capture.
 * Retries incomplete targets after each round, keeping results in target order.
 */
async function captureTargets(targets: CaptureTarget[], resources: CaptureResources): Promise<Blob[]> {
  // Without images there is nothing left to load, so a small output is already complete (e.g. an empty team slot)
  const expectsImages = targets.map(({ element }) => element.querySelector('img') != null)
  const blobs: (Blob | null)[] = targets.map(() => null)
  let lastError: unknown = null
  let remaining = targets.map((_, index) => index)

  for (let attempt = 1; attempt <= MAX_CAPTURE_ATTEMPTS && remaining.length > 0; attempt++) {
    const retry = new Set<number>()
    const checks: Promise<void>[] = []
    for (const index of remaining) {
      const target = targets[index]
      let canvas: HTMLCanvasElement
      try {
        canvas = await rasterizeElement(target.element, target.size, resources)
      } catch (e) {
        lastError = e
        retry.add(index)
        continue
      }
      checks.push(
        encodePng(canvas).then((blob) => {
          if (blob) {
            target.onEncoded?.(canvas)
            blobs[index] = blob
          }
          if (!blob || (expectsImages[index] && blob.size <= COMPLETE_CAPTURE_MIN_BYTES)) retry.add(index)
        }).catch((e: unknown) => {
          lastError = e
          retry.add(index)
        }),
      )
    }
    await Promise.all(checks)
    remaining = remaining.filter((index) => retry.has(index))
  }

  const captured = blobs.filter((blob): blob is Blob => blob != null)
  if (captured.length !== targets.length) {
    const msg = lastError instanceof Error ? lastError.message : 'unknown error'
    throw new Error(`Screenshot failed after ${MAX_CAPTURE_ATTEMPTS} attempts: ${msg}`)
  }
  return captured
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

  // Only successfully encoded attempts replace tiles in the composite.
  const targets: CaptureTarget[] = placements.map((placement) => ({
    element: placement.tile,
    size: placement.size,
    onEncoded: (tileCanvas) => {
      const x = placement.offset.x * SCREENSHOT_EXPORT_DPR
      const y = placement.offset.y * SCREENSHOT_EXPORT_DPR
      // Clear the previous attempt so it cannot show through transparent areas.
      ctx.clearRect(x, y, tileCanvas.width, tileCanvas.height)
      ctx.fillRect(x, y, tileCanvas.width, tileCanvas.height)
      ctx.drawImage(tileCanvas, x, y)
    },
  }))
  // Tiles are captured one at a time: snapdom keeps shared global capture state between calls
  await captureTargets(targets, resources)

  const blob = await encodePng(canvas)
  if (!blob) throw new Error('Tiled screenshot failed to encode')
  return blob
}

async function captureBlob(element: HTMLElement, size: ScreenshotSize, layout: ScreenshotLayout): Promise<Blob> {
  const resources = await prepareCaptureResources(element)
  switch (layout) {
    case ScreenshotLayout.TILED:
      return captureTiledBlob(element, size, resources)
    case ScreenshotLayout.SINGLE:
      return (await captureTargets([{ element, size }], resources))[0]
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
