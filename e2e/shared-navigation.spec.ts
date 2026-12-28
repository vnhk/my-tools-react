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

for (const tv of [false, true]) {
  test('QR login pairs a room only on TV, tv=' + tv, async ({ page }) => {
    await page.route('**/api/config', route => route.fulfill({ json: {} }))
    const requests: { roomId?: string }[] = []
    await page.route('**/api/auth/qr/generate', route => {
      requests.push(route.request().postDataJSON())
      return route.fulfill({ json: { uuid: 1, pollToken: 'test', number: 7, qrImage: '' } })
    })
    await page.route('**/api/auth/qr/poll**', route => route.fulfill({ status: 410, json: {} }))
    await page.goto(tv ? '/login-tv' : '/login')
    if (!tv) await page.getByRole('button', { name: 'QR Code' }).click()
    await expect(page.getByText('07', { exact: true })).toBeVisible()
    expect(requests.length).toBeGreaterThan(0)
    expect(requests.every(item => Boolean(item.roomId) === tv)).toBe(true)
    await expect(page.getByText('QR code expired.')).toBeVisible()
    await page.getByRole('button', { name: 'Generate New' }).click()
    await expect(page.getByText('07', { exact: true })).toBeVisible()
  })
}
