import { test, expect, setupAuth, pageResponse } from './fixtures'

test('desktop cards open the spreadsheet list and note editor', async ({ page }) => {
  await setupAuth(page)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.route('**/api/spreadsheet**', route => route.fulfill({ json: [] }))
  await page.route('**/api/canvas**', route => route.fulfill({ json: pageResponse([]) }))
  await page.goto('/home')
  await page.getByRole('button', { name: /^Spreadsheets/ }).click()
  await expect(page).toHaveURL(/\/spreadsheet$/)
  await expect(page.getByRole('button', { name: 'New Spreadsheet' })).toBeVisible()
  await page.goBack()
  await page.getByRole('button', { name: /^Notepad/ }).click()
  await expect(page).toHaveURL(/\/canvas$/)
  await expect(page.getByRole('button', { name: 'New Page' })).toBeVisible()
})

test('phone shortcuts update after resize', async ({ page }) => {
  await setupAuth(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/home')
  await expect(page.getByRole('button', { name: /^Body & Health/ })).toBeVisible()
  const scan = page.getByRole('button', { name: /^Scan Receipt/ })
  await expect(scan).toBeVisible()
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(scan).toHaveCount(0)
})
