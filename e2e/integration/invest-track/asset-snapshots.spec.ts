import { randomUUID } from 'node:crypto'
import { apiRequest, expect, test } from '../fixtures'

const assets = [
  { path: 'vehicle', body: { brand: 'Test', model: 'Compact', vehicleType: 'Car', productionYear: 2025 } },
  { path: 'real-estate', body: { realEstateType: 'Apartment' } },
  { path: 'valuable', body: { valuableType: 'Coins' } },
]

for (const { path, body } of assets) {
  test(`${path} retains valuation history when the asset is edited`, async ({ authedPage: page, token }) => {
    const url = `/api/invest-track/${path}`
    const name = `Asset ${randomUUID()}`
    const data = path === 'vehicle' ? { ...body, model: name } : { ...body, name }
    const created = await apiRequest(page.request, 'POST', url, token, data)
    expect(created.ok()).toBeTruthy()
    const { id } = await created.json()
    expect(id).toBeTruthy()
    const item = `${url}/${id}`
    const snapshots = `${item}/snapshots`
    try {
      const row = { snapshotDate: '2026-03-15', assetValue: 125.5, notes: 'Initial "valuation"' }
      const saved = await apiRequest(page.request, 'POST', snapshots, token, row)
      expect(saved.ok()).toBeTruthy()
      const { id: snapshotId } = await saved.json()
      const edit = await apiRequest(page.request, 'PUT', item, token, { ...data, description: 'Updated' })
      expect(edit.ok()).toBeTruthy()
      const changed = await apiRequest(page.request, 'PUT', `${snapshots}/${snapshotId}`, token, { assetValue: 150 })
      expect(changed.ok()).toBeTruthy()
      expect(await changed.json()).toMatchObject({ ...row, assetValue: 150, assetId: id, id: snapshotId })

      await page.goto(`/invest-track/${path}/${id}`)
      await expect(page.getByText(row.notes, { exact: true }).first()).toBeVisible()
      const csv = await apiRequest(page.request, 'GET', `${snapshots}/export`, token)
      expect(csv.ok()).toBeTruthy()
      expect(await csv.text()).toContain('"Initial ""valuation"""')
      const removed = await apiRequest(page.request, 'DELETE', `${snapshots}/${snapshotId}`, token)
      expect(removed.status()).toBe(204)
      const remaining = await apiRequest(page.request, 'GET', snapshots, token)
      expect(await remaining.json()).toEqual([])
    } finally {
      const cleanup = await apiRequest(page.request, 'DELETE', item, token)
      expect(cleanup.status()).toBe(204)
    }
  })
}
