import { test, expect } from './fixtures'

const photos = Array.from({ length: 60 }, (_, index) => ({
  id: String(index), filename: `image-${index}.jpg`, mediaType: 'PHOTO',
  dateTaken: '2026-01-02', favorite: true, tags: [],
}))

for (const path of ['/photos', '/photos/favorites', '/photos/albums/trip']) {
  test(`download one, multiple and all filtered files in ${path}`, async ({ authedPage: page }) => {
    const batches: string[][] = []
    await page.route('**/api/photos**', route => {
      const url = new URL(route.request().url())
      if (url.pathname === '/api/photos') {
        return route.fulfill({ json: url.searchParams.has('query') ? photos.slice(0, 3) : photos })
      }
      return route.fallback()
    })
    await page.route('**/api/photos/**', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname.endsWith('/download-zip')) {
        batches.push(route.request().postDataJSON())
        return route.fulfill({ body: 'archive', contentType: 'application/zip' })
      }
      if (pathname.endsWith('/albums/trip')) return route.fulfill({ json: { id: 'trip', name: 'Trip' } })
      return route.fulfill({ json: pathname.endsWith('/tags') ? {} : [] })
    })
    await page.goto(path)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const download = async (label: string) => {
      const pending = page.waitForEvent('download')
      await button(label).click()
      return (await pending).suggestedFilename()
    }
    await button('Select all (60)').click()
    expect(await download('Download ZIP')).toMatch(/\.zip$/)
    expect(batches[0]).toEqual(photos.map(photo => photo.id))
    await button('Deselect all (60)').click()
    const select = (index: number) => page.getByRole('checkbox', { name: `Select image-${index}.jpg` })
    await select(0).check()
    // Native anchor downloads can bypass Playwright request interception.
    await page.evaluate(() => {
      const originalClick = HTMLAnchorElement.prototype.click
      HTMLAnchorElement.prototype.click = function () {
        HTMLAnchorElement.prototype.click = originalClick
        document.body.dataset.download = this.download
        document.body.dataset.url = this.href
      }
    })
    await button('Download').click()
    await expect(page.locator('body')).toHaveAttribute('data-download', 'image-0.jpg')
    await expect(page.locator('body')).toHaveAttribute('data-url', /photos\/0\/file\?download=true/)
    await select(2).check()
    await download('Download ZIP')
    expect(batches[1]).toEqual(['0', '2'])
    await page.getByPlaceholder('Search by filename or tag...').fill('image')
    await expect(button('Clear')).toHaveCount(0)
    await button('Select all (3)').click()
    await download('Download ZIP')
    expect(batches[2]).toEqual(['0', '1', '2'])
  })
}
