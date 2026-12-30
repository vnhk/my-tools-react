import { randomUUID } from 'node:crypto'
import { apiRequest, test, expect, loginViaApi } from '../fixtures'
import type { DashboardData } from '../../../src/api/investments'

test('a dense dashboard chart shows the exact date for a point skipped on the axis', async ({ authedPage: page, token }) => {
  const name = `E2E-Dates-${randomUUID()}`
  const url = '/api/invest-track/wallets'
  const wallet = await apiRequest(page.request, 'POST', url, token, {
    name, currency: 'PLN', riskLevel: 'Low Risk', walletType: 'INVESTMENT', compareWithSP500: false,
  })
  expect(wallet.ok()).toBeTruthy()
  const { id } = await wallet.json()
  expect(id).toBeTruthy()
  try {
    const dates = Array.from({ length: 12 }, (_, i) => `2025-${String(i + 1).padStart(2, '0')}-17`)
    for (const [index, snapshotDate] of dates.entries()) {
      const saved = await apiRequest(page.request, 'POST', `${url}/${id}/snapshots`, token, {
        snapshotDate, portfolioValue: 1000 + index * 10, monthlyDeposit: index === 0 ? 1000 : 0,
      })
      expect(saved.ok()).toBeTruthy()
    }
    await page.setViewportSize({ width: 390, height: 840 })
    await page.addInitScript(() => localStorage.setItem('theme', 'retro-light'))
    const response = page.waitForResponse('**/api/invest-track/dashboard')
    await page.goto('/invest-track/dashboard')
    const data: DashboardData = await (await response).json()
    for (const tab of ['Dashboard', 'Balance', 'Earnings']) {
      await page.getByRole('button', { name: tab, exact: true }).click()
      const portfolio = tab === 'Dashboard'
      const title = portfolio ? 'Investment Portfolio: Balance vs Deposits' : new RegExp(name)
      const points = portfolio ? data.investTimeSeries.map(p => p.date) : dates
      const chart = page.getByRole('heading', { name: title }).locator('..')
      const ticks = chart.locator('.recharts-xAxis text')
      await expect(ticks.first()).toBeVisible()
      const visible = await ticks.allTextContents()
      const index = points.findIndex((date, i) => i > 0 && i < points.length - 1 && !visible.includes(date))
      expect(index).toBeGreaterThan(0)
      const grid = chart.locator('.recharts-cartesian-grid')
      await grid.scrollIntoViewIfNeeded()
      const box = await grid.boundingBox()
      if (!box) throw new Error('Chart grid is missing')
      await page.mouse.move(box.x + box.width * (index + 0.5) / points.length, box.y + box.height / 2)
      const tooltip = chart.getByRole('tooltip')
      await expect(tooltip.locator('strong')).toHaveText(points[index])
      await expect(tooltip).toContainText(tab === 'Earnings' ? 'Earnings' : 'Balance')
    }
  } finally {
    const cleanup = await apiRequest(page.request, 'DELETE', `${url}/${id}`, token)
    expect(cleanup.ok()).toBeTruthy()
  }
})

test.describe('Invest Track — Dashboard integration', () => {
  test.beforeEach(async ({ page }) => {
    await loginViaApi(page)
  })

  test('loads dashboard with KPIs and comparison toggles, switches tabs', async ({ page }) => {
    await page.goto('/invest-track/dashboard')

    // Inner tab navigation
    await expect(page.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Balance', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Earnings', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'FIRE', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Short Term Strategies', exact: true })).toBeVisible()

    // KPI sections render (proves the dashboard finished loading, not stuck on "Loading…")
    await expect(page.getByText('Investments', { exact: true })).toBeVisible()
    await expect(page.getByText('Savings & Net Worth')).toBeVisible()

    // Index/benchmark comparison toggles, including the fixed-deposit line
    await expect(page.getByText('Compare with:')).toBeVisible()
    const bankFixedCheckbox = page.getByLabel('Bank Fixed Deposit 3.5%')
    await expect(bankFixedCheckbox).toBeVisible()
    await bankFixedCheckbox.check()
    await expect(bankFixedCheckbox).toBeChecked()
    // Page keeps rendering after the toggle — no crash
    await expect(page.getByText('Investment Portfolio: Balance vs Deposits')).toBeVisible()

    // Switch to Balance tab — wallet filter panel appears
    await page.getByRole('button', { name: 'Balance', exact: true }).click()
    await expect(page.getByText('Compare with:')).toBeVisible()

    // Switch to FIRE tab
    await page.getByRole('button', { name: 'FIRE', exact: true }).click()
    await expect(page.getByText('Investments', { exact: true })).not.toBeVisible()
  })
})
