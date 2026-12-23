import {
  expect,
  test,
} from '@playwright/test'
import sampleSave from '../../src/data/sample-save.json' with { type: 'json' }

test('Relics filters combine locked and discarded states and clear together', async ({ page }) => {
  const [first, second, third] = sampleSave.relics
  const relics = [
    { ...first, locked: true, discarded: false },
    { ...second, locked: false, discarded: true },
    third, // Older saves have neither flag
  ]
  await page.addInitScript((save) => localStorage.setItem('state', JSON.stringify(save)), { ...sampleSave, relics })
  await page.goto('/#showcase')
  await page.getByRole('button', { name: 'Relics', exact: true }).click()
  const rows = page.locator('#relicGrid [role=row][row-id]')
  await expect(rows).toHaveCount(3)

  await page.getByRole('button', { name: 'Discarded', exact: true }).click()
  await page.getByRole('option', { name: 'Not discarded' }).click()
  await page.keyboard.press('Escape')
  await expect(rows).toHaveCount(2)

  await page.getByRole('button', { name: 'Locked', exact: true }).click()
  await page.getByRole('option', { name: 'Locked', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(rows).toHaveCount(1)
  await expect(rows).toHaveAttribute('row-id', first.id)

  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(rows).toHaveCount(3)
})
