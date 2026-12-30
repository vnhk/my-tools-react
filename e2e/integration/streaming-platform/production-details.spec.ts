import { randomUUID } from 'node:crypto'
import { test, expect } from '../fixtures'

test('poster search previews and saves only the resolved image from the available source', async ({ authedPage: page }) => {
  const name = `Poster-${randomUUID()}`
  const imageUrl = 'https://1.fwcdn.pl/film/test-poster.jpg'
  const admin = `**/api/streaming/admin/productions/${name}/poster`
  // Keep the paid API, third-party CDN and library writes outside the browser test.
  await page.route(`**/api/streaming/productions/${name}`, route => route.fulfill({
    json: { summary: { title: name, type: 'MOVIE', hasPoster: false }, episodes: [] },
  }))
  await page.route(`${admin}/search`, route => route.fulfill({
    json: { posters: [{ source: 'Filmweb', imageUrl }] },
  }))
  await page.route(imageUrl, route => route.fulfill({
    contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="150"/>',
  }))
  await page.route(`${admin}/by-url`, route => route.fulfill({ status: 200, body: '' }))
  await page.goto(`/streaming/production/${name}`)
  await page.getByRole('button', { name: /Admin/ }).click()
  await page.getByRole('button', { name: 'Find with OpenAI' }).click()
  const poster = page.getByRole('img', { name: `${name} poster from Filmweb` })
  await expect(poster).toHaveAttribute('src', imageUrl)
  await expect(poster).toHaveJSProperty('naturalWidth', 100)
  await expect(page.getByRole('img', { name: /poster from IMDb/ })).toHaveCount(0)
  const save = page.waitForRequest(`${admin}/by-url`)
  await page.getByRole('button', { name: 'Save poster', exact: true }).click()
  expect((await save).postDataJSON()).toEqual({ imageUrl, replaceExisting: false })
})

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
