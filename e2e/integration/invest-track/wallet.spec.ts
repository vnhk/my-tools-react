import { randomUUID } from 'node:crypto'
import { apiRequest, test, expect, loginViaApi } from '../fixtures'
import type { Page } from '@playwright/test'

const openWallets = async (page: Page) => page.goto('/invest-track/assets')

const createWallet = async (page: Page, name: string) => {
  await openWallets(page)
  await page.getByRole('button', { name: /New Wallet/ }).click()
  await page.getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Save' }).click()
  const walletCard = page.getByRole('button', { name: new RegExp(name) })
  await expect(walletCard).toBeVisible()
  return walletCard
}

const deleteCurrentWallet = async (page: Page) => {
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page).toHaveURL('/invest-track/assets')
}

test('opening a wallet in a new tab preserves the filtered Assets view', async ({ authedPage: page, token }) => {
  const url = '/api/invest-track/wallets'
  const name = `E2EWallet-${randomUUID()}`
  const ids: string[] = []
  try {
    for (const [walletType, currency] of [['SAVINGS', 'PLN'], ['CASH', 'PLN'], ['SAVINGS', 'EUR']]) {
      const created = await apiRequest(page.request, 'POST', url, token, {
        name: `${name}-${walletType}${currency === 'EUR' ? '-EUR' : ''}`, currency, riskLevel: 'Low Risk', walletType,
        compareWithSP500: false, enableAutoSnapshot: false,
      })
      expect(created.ok()).toBeTruthy()
      const { id } = await created.json()
      expect(id).toBeTruthy()
      ids.push(id)
    }
    await openWallets(page)
    const filters = page.getByRole('group', { name: 'Wallet types filters' })
    const filter = filters.getByRole('button', { name: 'Cash', exact: true })
    const cash = page.getByRole('heading', { level: 3, name: 'Cash', exact: true })
    const savings = page.getByRole('heading', { level: 3, name: 'Savings', exact: true })
    const savingsTotals = page.getByRole('group', { name: 'Savings totals' })
    const cashTotals = page.getByRole('group', { name: 'Cash totals' })
    await expect(cashTotals.locator('[data-currency="PLN"]')).toBeVisible()
    await expect(cash).toBeVisible()
    await expect(savings).toBeVisible()
    await expect(page.getByRole('heading', { level: 3 }).filter({ hasText: /^(Cash|Savings)$/ }))
      .toHaveText(['Cash', 'Savings'])
    await filter.click()
    await expect(cash).toHaveCount(0)
    const link = page.getByRole('link', { name: `Open ${name}-SAVINGS in a new tab`, exact: true })
    const detail = `/invest-track/wallets/${ids[0]}`
    await expect(link).toHaveAttribute('href', detail)
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await expect(savings).toBeVisible()
      await expect(savingsTotals.locator('[data-currency="EUR"]')).toBeVisible()
      await expect(savingsTotals.locator('[data-currency="PLN"]')).toBeVisible()
      await expect(cashTotals).toHaveCount(0)
      expect(await savingsTotals.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
      await expect(cash).toHaveCount(0)
      const [tab] = await Promise.all([
        page.context().waitForEvent('page'),
        width === 360 ? link.click() : link.press('Enter'),
      ])
      try {
        await expect(tab).toHaveURL(detail)
        await expect(tab.getByRole('link', { name: `${name}-SAVINGS`, exact: true })).toBeVisible()
      } finally {
        await tab.close()
      }
      await expect(page).toHaveURL('/invest-track/assets')
      await expect(filter).toHaveAttribute('aria-pressed', 'false')
      await expect(page.getByText(`${name}-CASH`, { exact: true })).toHaveCount(0)
    }
    const all = filters.getByRole('button', { name: 'All', exact: true })
    await all.click()
    await expect(cash).toBeVisible()
    await all.click()
    await expect(cash).toHaveCount(0)
    await expect(savings).toHaveCount(0)
    await expect(page.getByRole('button', { name: /New Wallet/ })).toHaveCount(1)
    await all.click()
    await page.getByRole('button', { name: new RegExp(`${name}-SAVINGS`) }).filter({ hasNotText: '-EUR' }).click()
    await expect(page).toHaveURL(detail)
  } finally {
    const cleanup = await Promise.all(ids.map(id => apiRequest(page.request, 'DELETE', `${url}/${id}`, token)))
    for (const response of cleanup) expect(response.ok()).toBeTruthy()
  }
})

test.describe('Invest Track — Wallets integration', () => {
  test.beforeEach(async ({ page }) => {
    await loginViaApi(page)
  })

  test('create wallet, verify it appears in list, then delete it', async ({ page }) => {
    const wallet = await createWallet(page, 'E2EWallet')
    await wallet.click()
    await expect(page).toHaveURL(/\/invest-track\/wallets\/.+/)
    await deleteCurrentWallet(page)
    await expect(page.getByRole('button', { name: /E2EWallet/ })).toHaveCount(0)
  })

  test('edit wallet name', async ({ page }) => {
    const wallet = await createWallet(page, 'E2EWalletEdit')
    await wallet.click()
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    await page.getByLabel('Name').fill('E2EWalletRenamed')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('link', { name: 'E2EWalletRenamed', exact: true })).toBeVisible()
    await deleteCurrentWallet(page)
    await expect(page.getByRole('button', { name: /E2EWalletRenamed/ })).toHaveCount(0)
  })

  test('navigate to wallet detail and back', async ({ page }) => {
    const wallet = await createWallet(page, 'E2EWalletNav')
    await wallet.click()
    await expect(page).toHaveURL(/\/invest-track\/wallets\/.+/)
    await expect(page.getByText('← Wallets')).toBeVisible()
    await page.getByText('← Wallets').click()
    await expect(page).toHaveURL('/invest-track/assets')
    await expect(page.getByRole('button', { name: /E2EWalletNav/ })).toBeVisible()
    await page.getByRole('button', { name: /E2EWalletNav/ }).click()
    await deleteCurrentWallet(page)
  })

  test('shows validation error when name is missing', async ({ page }) => {
    await openWallets(page)
    await page.getByRole('button', { name: /New Wallet/ }).click()
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText(/required/i).first()).toBeVisible()
  })

  test('add snapshot, verify it appears, edit it, then delete it', async ({ page }) => {
    const wallet = await createWallet(page, 'E2EWalletSnapshot')
    await wallet.click()
    await expect(page).toHaveURL(/\/invest-track\/wallets\/.+/)

    await page.getByRole('button', { name: /Add Snapshot/i }).click()
    await page.locator('label:has-text("Snapshot Date") + input').fill('2025-01-01')
    await page.locator('label:has-text("Portfolio Value") + input').fill('10000')
    await page.locator('label:has-text("Monthly Deposit") + input').fill('500')
    await page.locator('label:has-text("Monthly Withdrawal") + input').fill('0')
    await page.locator('label:has-text("Monthly Earnings") + input').fill('100')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('cell', { name: '2025-01-01' })).toBeVisible()

    await page.getByRole('row', { name: /2025-01-01/ }).click()
    await expect(page.getByRole('dialog', { name: 'Edit Snapshot' })).toBeVisible()
    await page.locator('label:has-text("Monthly Deposit") + input').fill('999')
    await page.getByRole('button', { name: 'Save' }).click()

    await page.getByRole('row', { name: /2025-01-01/ }).getByRole('checkbox').check()
    page.once('dialog', dialog => dialog.accept())
    await page.getByRole('button', { name: 'Delete', exact: true }).last().click()
    await expect(page.getByRole('cell', { name: '2025-01-01' })).not.toBeVisible()

    await deleteCurrentWallet(page)
    await expect(page.getByRole('button', { name: /E2EWalletSnapshot/ })).toHaveCount(0)
  })
})

test('deleting a wallet hides its snapshots and prevents new ones', async ({ authedPage: page, token }) => {
  const url = '/api/invest-track/wallets'
  const created = await apiRequest(page.request, 'POST', url, token, {
    name: 'Delete with snapshots ' + randomUUID(), currency: 'PLN', riskLevel: 'Low Risk',
    walletType: 'SAVINGS', compareWithSP500: false, enableAutoSnapshot: false,
  })
  expect(created.ok()).toBeTruthy()
  const { id } = await created.json()
  const path = url + '/' + id
  const snapshots = path + '/snapshots'
  let deleted = false
  try {
    for (const snapshotDate of ['2026-01-31', '2026-02-28']) {
      const row = await apiRequest(page.request, 'POST', snapshots, token, { snapshotDate, portfolioValue: 100 })
      expect(row.ok()).toBeTruthy()
    }
    const before = await apiRequest(page.request, 'GET', snapshots, token)
    expect(await before.json()).toHaveLength(2)
    await page.goto('/invest-track/wallets/' + id)
    await deleteCurrentWallet(page)
    deleted = true
    expect((await apiRequest(page.request, 'GET', path, token)).status()).toBe(404)
    const after = await apiRequest(page.request, 'GET', snapshots, token)
    expect(after.ok()).toBeTruthy()
    expect(await after.json()).toEqual([])
    const late = await apiRequest(page.request, 'POST', snapshots, token, {
      snapshotDate: '2026-03-31', portfolioValue: 150,
    })
    expect(late.status()).toBe(404)
  } finally {
    if (!deleted) await apiRequest(page.request, 'DELETE', path, token)
  }
})
