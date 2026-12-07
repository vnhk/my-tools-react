import { test, expect, loginViaApi } from '../fixtures'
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
