import { test, expect } from './fixtures'

test('a series opens the first populated season and links to the real episode folder ID', async ({ authedPage: page }) => {
  await page.setViewportSize({ width: 390, height: 840 })
  await page.route('**/api/streaming/productions/Series', route => route.fulfill({
    json: {
      summary: { title: 'Series', type: 'TV_SERIES', videoFormat: 'HLS', categories: [], tags: [], audioLang: [] },
      seasons: [
        { name: 'Season 1', episodes: [] },
        { name: 'Season 2', episodes: [{ name: 'S02E01', id: 'real-folder-id' }] },
      ],
    },
  }))
  await page.goto('/streaming/production/Series')
  await expect(page.getByRole('link', { name: /S02E01/ })).toHaveAttribute('href', '/streaming/player/Series/real-folder-id')
  await page.getByRole('button', { name: /Season 1/ }).click()
  await expect(page.getByText('No episodes found in this season.')).toBeVisible()
  await expect(page).toHaveURL(/\/streaming\/production\/Series$/)
})

test('Start over plays the current episode from zero and saves progress immediately', async ({ authedPage: page }) => {
  await page.route('**/api/streaming/productions/Series/video/episode', route => route.fulfill({
    json: { videoName: 'Episode', videoFormat: 'MP4', videoUrl: '/sample.mp4', watchProgress: 90, nextEpisodeId: 'other' },
  }))
  await page.route('**/sample.mp4*', route => route.fulfill({ contentType: 'video/mp4', body: '' }))
  await page.route('**/api/streaming/watch-progress', route => route.fulfill({ status: 204 }))
  await page.goto('/streaming/player/Series/episode')
  const video = page.locator('video')
  await video.evaluate((element: HTMLVideoElement) => {
    Object.defineProperty(element, 'currentTime', { value: 0, writable: true })
    element.play = async () => { element.dataset.playedAt = String(element.currentTime) }
    element.dispatchEvent(new Event('loadedmetadata'))
  })
  await expect(video).toHaveJSProperty('currentTime', 90)
  const saved = page.waitForRequest('**/api/streaming/watch-progress')
  await page.getByRole('button', { name: 'Start over' }).click()
  expect((await saved).postDataJSON()).toEqual({ videoId: 'episode', currentTime: 0 })
  await expect(video).toHaveAttribute('data-played-at', '0')
  await expect(page).toHaveURL(/\/Series\/episode$/)
})
