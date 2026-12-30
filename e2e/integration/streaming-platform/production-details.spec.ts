import { randomUUID } from 'node:crypto'
import { test, expect } from '../fixtures'

for (const player of [false, true]) {
  test(`unavailable ${player ? 'video' : 'series'} stays on its page and can retry`, async ({ authedPage: page }) => {
    const name = `Unavailable-${randomUUID()}`
    const id = randomUUID()
    const url = player ? `/streaming/player/${name}/${id}` : `/streaming/production/${name}`
    const api = `**/api/streaming/productions/${name}${player ? '/video/' + id : ''}`
    await page.setViewportSize(player ? { width: 1440, height: 900 } : { width: 390, height: 844 })
    await page.goto(url)
    const alert = page.getByRole('alert').filter({ hasText: 'Could not load' })
    await expect(alert).toBeVisible()
    await expect(page).toHaveURL(url)
    const response = page.waitForResponse(api)
    await alert.getByRole('button', { name: 'Retry' }).click()
    expect((await response).status()).toBe(404)
    await expect(alert).toBeVisible()
    await expect(page).toHaveURL(url)
    await expect(alert.getByRole('link')).toHaveAttribute('href', player ? `/streaming/production/${name}` : '/streaming')
  })
}
