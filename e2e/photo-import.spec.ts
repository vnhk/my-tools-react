import type { Page } from '@playwright/test'
import { test, expect } from './fixtures'

const item = {
  id: 'camera', filename: 'Lake.TiF', mediaType: 'PHOTO',
  dateTaken: '2026-01-02', favorite: false, tags: [],
}

async function mockLibrary(page: Page, list: () => typeof item[]) {
  await page.route('**/api/photos**', route => {
    const url = new URL(route.request().url())
    return url.pathname === '/api/photos' ? route.fulfill({ json: list() }) : route.fallback()
  })
  await page.route('**/api/photos/**', route => {
    const { pathname, searchParams } = new URL(route.request().url())
    if (pathname.endsWith('/formats')) return route.fulfill({ json: ['avif', 'heif', 'nef', 'tif'] })
    if (pathname.endsWith('/thumbnails/batch')) {
      return route.fulfill({ json: [{ id: item.id, status: 'REJECTED', thumbnailBytes: null, retryAfterSeconds: null }] })
    }
    if (pathname.endsWith('/file')) {
      return route.fulfill({ status: searchParams.has('preview') ? 422 : 404 })
    }
    return route.fulfill({ json: pathname.endsWith('/tags') ? {} : [] })
  })
}

test('a mixed import reports each failure and refreshes the timeline for indexed files', async ({ authedPage: page }) => {
  const indexed: typeof item[] = []
  await mockLibrary(page, () => indexed)
  await page.route('**/api/photos/upload**', route => {
    const body = route.request().postDataBuffer()?.toString()
    if (body?.includes('._Lake.heif')) {
      return route.fulfill({ status: 415, json: { message: 'AppleDouble files cannot be imported.' } })
    }
    if (body?.includes('Lost.avif')) return route.fulfill({ json: {} })
    indexed.push(item)
    return route.fulfill({ json: item })
  })
  await page.goto('/photos')
  const picker = page.locator('header input[type=file]')
  await expect(picker).toHaveAttribute('accept', '.avif,.heif,.nef,.tif')
  await picker.setInputFiles(['._Lake.heif', item.filename, 'Lost.avif'].map(name => ({
    name, mimeType: 'application/octet-stream', buffer: Buffer.from('file'),
  })))
  await expect(page.getByText('1 of 3 indexed · 2 failed')).toBeVisible()
  const results = page.locator('details li')
  await expect(results).toHaveText([
    '._Lake.heif · AppleDouble files cannot be imported.',
    'Lake.TiF · Indexed',
    /Lost\.avif · Indexing was not confirmed/,
  ])
  await expect(page.getByRole('checkbox', { name: 'Select Lake.TiF' })).toBeAttached()
  await page.getByRole('button', { name: 'Dismiss', exact: true }).click()
  await expect(results).toHaveCount(0)
})

test('a missing camera decoder keeps the original available for download', async ({ authedPage: page }) => {
  await mockLibrary(page, () => [{ ...item, filename: 'Lake.NEF' }])
  await page.goto('/photos?photo=camera')
  await expect(page.getByText('Preview unavailable. Use Download to open the original file.')).toBeVisible()
  const original = page.locator('a[download="Lake.NEF"]')
  await expect(original).toHaveAttribute('href', /\/api\/photos\/camera\/file\?download=true/)
  await expect(original).not.toHaveAttribute('href', /preview=/)
})
