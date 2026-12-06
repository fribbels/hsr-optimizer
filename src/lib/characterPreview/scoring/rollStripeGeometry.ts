const ROLL_STRIPE_SELECTOR = 'svg[data-roll-stripe-cap]'

export function alignRollStripe(svg: SVGSVGElement, layoutLeft: number, layoutWidth: number, pixelsPerLayoutPixel: number) {
  const cap = Number(svg.dataset.rollStripeCap)
  const origin = Math.round(layoutLeft * pixelsPerLayoutPixel)
  const pixelWidth = Math.max(1, Math.round((layoutLeft + layoutWidth) * pixelsPerLayoutPixel) - origin)
  const gap = Math.max(1, Math.round(pixelsPerLayoutPixel))
  const rollWidth = Math.max(0, pixelWidth - (cap - 1) * gap) / cap

  svg.style.left = `${origin / pixelsPerLayoutPixel - layoutLeft}px`
  svg.style.width = `${pixelWidth / pixelsPerLayoutPixel}px`
  svg.setAttribute('viewBox', `0 0 ${pixelWidth} 1`)

  // Round cumulative roll widths so every gap is exact without drifting along the bar.
  let totalRatio = 0
  let gapOffset = 0
  for (const path of svg.querySelectorAll<SVGPathElement>('path[data-roll-stripe-count][data-roll-stripe-ratio]')) {
    const count = Number(path.dataset.rollStripeCount)
    const ratio = Number(path.dataset.rollStripeRatio)
    let geometry = ''
    for (let roll = 0; roll < count; roll++) {
      const start = Math.round(totalRatio * rollWidth) + gapOffset
      totalRatio += ratio
      const end = Math.round(totalRatio * rollWidth) + gapOffset
      geometry += `M${start} 0H${end}V1H${start}Z`
      gapOffset += gap
    }
    path.setAttribute('d', geometry)
  }
}

export function alignRollStripesForCapture(source: Element, clone: Element, pixelRatio: number) {
  const sourceStripes = source.querySelectorAll<SVGSVGElement>(ROLL_STRIPE_SELECTOR)
  if (!sourceStripes.length) return

  const captureLeft = source.getBoundingClientRect().left
  const clonedStripes = clone.querySelectorAll<SVGSVGElement>(ROLL_STRIPE_SELECTOR)
  for (const [index, svg] of clonedStripes.entries()) {
    const track = sourceStripes[index]?.parentElement
    if (!track) continue

    const bounds = track.getBoundingClientRect()
    const layoutWidth = Number.parseFloat(getComputedStyle(track).width)
    if (bounds.width <= 0 || !(layoutWidth > 0)) continue

    // Screenshot tiles are captured at layout size, even when the live cards are scaled down.
    const layoutLeft = (bounds.left - captureLeft) * layoutWidth / bounds.width
    alignRollStripe(svg, layoutLeft, layoutWidth, pixelRatio)
  }
}
