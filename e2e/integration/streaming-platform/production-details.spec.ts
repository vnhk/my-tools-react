import { randomUUID } from 'node:crypto'
import { test, expect } from '../fixtures'

for (const hasPoster of [false, true]) {
  test(`manual URL import ${hasPoster ? 'replaces' : 'adds'} a poster without OpenAI`, async ({ authedPage: page }) => {
    const name = `Poster-${randomUUID()}`
    const imageUrl = 'https://images.example.org/cover?id=42'
    const admin = `**/api/streaming/admin/productions/${name}/poster`
    const details = `**/api/streaming/productions/${name}`
    let searches = 0
    const saves: unknown[] = []
    await page.setViewportSize(hasPoster ? { width: 1440, height: 900 } : { width: 390, height: 844 })
    await page.route(details, route => route.fulfill({
      json: { summary: { title: name, type: 'MOVIE', hasPoster: hasPoster || saves.length > 1 }, episodes: [] },
    }))
    await page.route(`${admin}/search`, route => {
      searches++
      return route.abort()
    })
    await page.route(`${admin}/by-url`, route => {
      saves.push(route.request().postDataJSON())
      return saves.length === 1
        ? route.fulfill({ status: 400, json: { message: 'Use a direct image link.' } })
        : route.fulfill({ status: 200, body: '' })
    })
    await page.goto(`/streaming/production/${name}`)
    await page.getByRole('button', { name: /Admin/ }).click()
    const add = page.getByRole('button', { name: 'Add poster by URL' })
    await add.click()
    const dialog = page.getByRole('dialog', { name: 'Add poster by URL' })
    const input = dialog.getByLabel('Poster URL')
    const submit = dialog.getByRole('button', { name: hasPoster ? 'Replace poster' : 'Save poster' })
    await input.fill(imageUrl)
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    expect(saves).toHaveLength(0)
    await add.click()
    await expect(input).toHaveValue('')
    await submit.click()
    await expect(dialog.getByRole('alert')).toContainText('HTTPS')
    expect(saves).toHaveLength(0)
    await input.fill('https://images.example.org/page')
    await submit.click()
    await expect(dialog.getByRole('alert')).toHaveText('Use a direct image link.')
    await input.fill(imageUrl)
    const reload = page.waitForResponse(details)
    await submit.click()
    await reload
    await expect(dialog).toHaveCount(0)
    expect(saves).toHaveLength(2)
    expect(saves[1]).toEqual({ imageUrl, replaceExisting: hasPoster, manual: true })
    expect(searches).toBe(0)
  })
}

test('poster search previews and saves a Filmweb root CDN image when IMDb is unavailable', async ({ authedPage: page }) => {
  const name = `Poster-${randomUUID()}`
  const imageUrl = 'https://fwcdn.pl/fpo/32/77/10113277/test-poster.jpg'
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
