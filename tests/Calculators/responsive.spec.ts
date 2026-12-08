import {
  expect,
  test,
} from '@playwright/test'

test('Aha keeps the graph readable and the calculator pannable across the sidebar breakpoint', async ({ page }) => {
  await page.goto('/hsr-optimizer/#aha')
  const graph = page.getByTestId('aha-base-speed-track')
  const source = page.getByText('Aha Global', { exact: true })
  const baseRow = graph.locator('..')

  for (const width of [393, 768, 769, 1440]) {
    await page.setViewportSize({ width, height: 852 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expect.poll(() => graph.evaluate((node) => node.clientWidth)).toBeGreaterThanOrEqual(320)
    await source.scrollIntoViewIfNeeded()
    await expect(source).toBeInViewport({ ratio: 1 })
    const contribution = baseRow.getByText(/^\+ /)
    await contribution.scrollIntoViewIfNeeded()
    await expect(contribution).toBeInViewport({ ratio: 1 })
  }
})
