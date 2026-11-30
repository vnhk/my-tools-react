import { test, expect, setupAuth } from './fixtures'

const initialWallet = {
  id: 'wallet-1', name: 'Bond Wallet', description: null, currency: 'PLN', riskLevel: 'Low Risk',
  walletType: 'BONDS', compareWithSP500: true, enableAutoSnapshot: false,
  autoSnapshotStartDate: null, autoSnapshotDayOfMonth: null, autoSnapshotEndDate: null,
  autoSnapshotRatePercent: null, createdDate: null, modificationDate: null,
  currentValue: 1000, totalDeposits: 1000, totalWithdrawals: 0, totalEarnings: 0, returnRate: 0,
}

async function mockWalletApi(page: Parameters<typeof setupAuth>[0]) {
  let wallet = { ...initialWallet }
  let updateRequest: Record<string, unknown> | null = null
  await page.route('**/api/invest-track/wallets/wallet-1', (route) => {
    if (route.request().method() === 'PUT') {
      updateRequest = route.request().postDataJSON()
      wallet = { ...wallet, ...updateRequest }
    }
    return route.fulfill({ json: wallet })
  })
  await page.route('**/api/invest-track/wallets/wallet-1/metrics', (route) => route.fulfill({ json: {} }))
  await page.route('**/api/invest-track/wallets/wallet-1/snapshots', (route) => route.fulfill({ json: [] }))
  return () => updateRequest
}

test('saves automatic snapshot schedule from the wallet configuration form', async ({ page }) => {
  await setupAuth(page)
  const getUpdateRequest = await mockWalletApi(page)
  await page.goto('/invest-track/wallets/wallet-1')
  await page.getByRole('button', { name: 'Edit' }).click()

  await page.getByLabel('Enable Automatic Monthly Snapshots').check()
  await page.getByLabel('Automatic Snapshot Start Date').fill('2026-01-15')
  await page.getByLabel('Automatic Snapshot Day of Month').fill('31')
  await page.getByLabel('Automatic Snapshot End Date (Optional)').fill('2026-12-31')
  await page.getByLabel('Monthly Rate (%)').fill('5.25')
  await page.getByRole('button', { name: 'Save' }).click()

  await expect.poll(() => getUpdateRequest()).toMatchObject({
    enableAutoSnapshot: true,
    autoSnapshotStartDate: '2026-01-15',
    autoSnapshotDayOfMonth: 31,
    autoSnapshotEndDate: '2026-12-31',
    autoSnapshotRatePercent: 5.25,
  })
})

test('requires schedule settings only when automatic snapshots are enabled', async ({ page }) => {
  await setupAuth(page)
  const getUpdateRequest = await mockWalletApi(page)
  await page.goto('/invest-track/wallets/wallet-1')
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Enable Automatic Monthly Snapshots').check()
  await page.getByRole('button', { name: 'Save' }).click()

  await expect(page.getByText('Start date is required when automatic snapshots are enabled')).toBeVisible()
  expect(getUpdateRequest()).toBeNull()
})
