import {
  expect,
  type Locator,
  type Page,
  test,
} from '@playwright/test'
import { showcaseProfile } from './profile'

const uid = '600000001'
const phone = { width: 393, height: 852 }
const desktop = { width: 1780, height: 1000 }

test.use({ storageState: { cookies: [], origins: [] } })

async function mockProfile(page: Page, missingHead = false) {
  await page.route(`**/profile/${uid}`, (route) => route.fulfill({ json: showcaseProfile(missingHead) }))
}

test('Home search is clickable at phone width and across the navigation breakpoint', async ({ page }) => {
  await mockProfile(page)
  await page.goto('/hsr-optimizer/#home')
  const search = page.getByRole('button', { name: 'Search', exact: true })
  for (const width of [768, 769, phone.width]) {
    await page.setViewportSize({ width, height: phone.height })
    await expect(search).toBeInViewport({ ratio: 1 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  await page.getByPlaceholder('UID', { exact: true }).filter({ visible: true }).fill(uid)
  await search.click()
  await expect(page).toHaveURL(new RegExp(`#showcase\\?id=${uid}$`))
  await expect(page.getByRole('button', { name: 'Evanescia', pressed: true })).toBeVisible()
  const roster = page.getByRole('button', { name: 'Evanescia', pressed: true }).locator('..')
  await expect(roster.getByRole('button')).toHaveCount(8)
  for (const button of await roster.getByRole('button').all()) {
    await expect(button).toBeInViewport({ ratio: 1 })
  }
})

async function gradePositions(chart: Locator) {
  return chart.evaluate(async (element) => {
    await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished))
    const bounds = element.getBoundingClientRect()
    return Object.fromEntries(Array.from(element.querySelectorAll<HTMLElement>('[data-grade]'), (tick) => {
      const line = tick.firstElementChild!.getBoundingClientRect()
      const center = line.left + line.width / 2
      return [tick.dataset.grade!, (center - bounds.left) / bounds.width]
    }))
  })
}

test('the compact score ruler preserves every desktop graduation and the SS and AEON labels', async ({ page }) => {
  await mockProfile(page)
  await page.setViewportSize(desktop)
  await page.goto(`/hsr-optimizer/#showcase?id=${uid}`)
  await page.getByText('DPS Benchmark', { exact: true }).filter({ visible: true }).first().click()
  const aeon = page.locator('[data-grade="AEON"]').filter({ has: page.locator('span:visible') })
  const chart = aeon.locator('..')
  const grades = chart.locator('[data-grade]')
  await expect(chart.getByText('200%', { exact: true }).locator('..')).toContainText(/[1-9][\d,.]*k/i)
  await expect(aeon.locator('span')).toHaveText(['AEON', '150%'])
  await expect(chart.locator('[data-grade="SS"] span')).toHaveText(['SS', '100%'])
  const wide = await gradePositions(chart)
  expect(wide['SS+']).toBeGreaterThan(wide.SS)
  expect(wide['SS+']).toBeLessThan(wide.AEON)
  await page.setViewportSize(phone)
  await expect(chart.locator('[data-grade="SS+"] span')).toHaveCount(0)
  await expect(aeon.locator('span')).toHaveText(['AEON', '150%'])
  await expect(chart.locator('[data-grade="SS"] span')).toHaveText(['SS', '100%'])
  await expect(chart.getByText('0%', { exact: true })).toBeVisible()
  await expect(chart.getByText('200%', { exact: true })).toBeVisible()
  const compact = await gradePositions(chart)
  expect(Object.keys(compact)).toEqual(Object.keys(wide))
  for (const [grade, position] of Object.entries(wide)) {
    expect(compact[grade], grade).toBeCloseTo(position, 3)
  }
  const marks = grades.locator(':scope > div')
  await expect(marks).toHaveCount(Object.keys(wide).length)
  for (const mark of await marks.all()) {
    await expect(mark).toBeVisible()
  }
})

test('a missing head keeps its slot and each equipped substat lines up with its TBP rolls', async ({ page }) => {
  await mockProfile(page, true)
  await page.setViewportSize(phone)
  await page.goto(`/hsr-optimizer/#showcase?id=${uid}`)
  await page.getByText('Substat Rolls', { exact: true }).filter({ visible: true }).first().click()
  const slots = page.getByTestId('tbp-relic-grid').locator(':scope > *')
  await expect(slots.first()).toContainText('No relic equipped')
  for (const viewport of [phone, desktop]) {
    await page.setViewportSize(viewport)
    await expect(slots).toHaveCount(6)
    await expect(slots.filter({ has: page.locator('[data-substat]') })).toHaveCount(5)
    await expect(slots.first().locator('[data-substat]')).toHaveCount(0)
    const panels = slots.nth(1).locator(':scope > *')
    await expect(panels).toHaveCount(2)
    for (const panel of await panels.all()) {
      await expect(panel.locator('[data-substat]')).toHaveCount(4)
    }
    const [left, right] = await panels.evaluateAll((nodes) =>
      nodes.map((node) => ({
        height: node.getBoundingClientRect().height,
        rows: Array.from(node.querySelectorAll('[data-substat]'), (row) => {
          const bounds = row.getBoundingClientRect()
          return { stat: row.getAttribute('data-substat'), center: bounds.top + bounds.height / 2 }
        }),
      }))
    )
    expect(right.height).toEqual(left.height)
    for (const [index, row] of left.rows.entries()) {
      expect(right.rows[index].stat).toBe(row.stat)
      expect(Math.abs(right.rows[index].center - row.center)).toBeLessThanOrEqual(1)
    }
  }
})
