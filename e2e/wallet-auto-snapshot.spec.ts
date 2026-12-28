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
  await page.route('**/api/invest-track/wallets/wallet-1/auto-snapshot/preview', route => route.fulfill({ status: 204 }))
  await page.route('**/api/invest-track/wallets/wallet-1/auto-snapshot/validate', route => {
    const {enabled, startDate, dayOfMonth} = route.request().postDataJSON()
    const errors: Record<string, string> = {}
    if (enabled && !startDate) errors.autoSnapshotStartDate = 'Automatic Snapshot Start Date is required when automatic snapshots are enabled'
    if (enabled && !dayOfMonth) errors.autoSnapshotDayOfMonth = 'Automatic Snapshot Day of Month is required'
    return route.fulfill({ json: {valid: !Object.keys(errors).length, errors, calculatedValues: {}, notes: ''} })
  })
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
  await page.getByLabel('Earnings rule').fill('5.25')
  await expect(page.getByRole('button', {name: 'Save'})).toBeDisabled()
  await page.getByRole('button', {name: 'Validate'}).click()
  await expect(page.getByText('Validation successful')).toBeVisible()
  await page.getByRole('button', { name: 'Save' }).click()

  await expect.poll(() => getUpdateRequest()).toMatchObject({
    enableAutoSnapshot: true,
    autoSnapshotStartDate: '2026-01-15',
    autoSnapshotDayOfMonth: 31,
    autoSnapshotEndDate: '2026-12-31',
    autoSnapshotEarningsRule: '5.25',
  })
})

test('requires schedule settings only when automatic snapshots are enabled', async ({ page }) => {
  await setupAuth(page)
  const getUpdateRequest = await mockWalletApi(page)
  await page.goto('/invest-track/wallets/wallet-1')
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Enable Automatic Monthly Snapshots').check()
  await page.getByRole('button', { name: 'Validate' }).click()

  await expect(page.getByText('Automatic Snapshot Start Date is required when automatic snapshots are enabled')).toBeVisible()
  await expect(page.getByRole('button', {name: 'Save'})).toBeDisabled()
  expect(getUpdateRequest()).toBeNull()
})

test('wallet history sorts by value across pages and keeps the preview separate', async ({page}) => {
  await setupAuth(page)
  await mockWalletApi(page)
  const snapshots = Array.from({length: 26}, (_, index) => ({
    id: String(index), walletId: 'wallet-1', snapshotDate: '2026-01-' + String(index + 1).padStart(2, '0'),
    portfolioValue: (index + 7) % 26, monthlyDeposit: 0, monthlyWithdrawal: 0, monthlyEarnings: 0,
    notes: 'Saved valuation ' + index,
  }))
  await page.route('**/api/invest-track/wallets/wallet-1/snapshots', route => route.fulfill({json: snapshots}))
  await page.route('**/api/invest-track/wallets/wallet-1/auto-snapshot/preview', route =>
    route.fulfill({json: {...snapshots[0], snapshotDate: '2026-02-01', notes: 'Preview'}}))
  await page.goto('/invest-track/wallets/wallet-1')
  const rows = page.getByRole('row').filter({hasText: 'Saved valuation'})
  await expect(rows).toHaveCount(25)
  await expect(rows.first()).toContainText('2026-01-26')
  await page.getByRole('columnheader', {name: /Portfolio Value/}).click()
  await expect(rows.first()).toContainText('2026-01-20')
  await page.getByRole('button', {name: '›', exact: true}).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('2026-01-19')
  await expect(page.getByRole('row').filter({hasText: 'Future snapshot'})).toHaveCount(1)
  await page.getByRole('button', {name: 'Add Snapshot'}).click()
  const dialog = page.getByRole('dialog', {name: 'New Snapshot'})
  await expect(dialog.getByLabel('Portfolio Value')).toHaveValue('6')
  await dialog.getByLabel('Portfolio Value').fill('12 * 2')
  await dialog.getByLabel('Notes').click()
  await expect(dialog.getByLabel('Portfolio Value')).toHaveValue('24')
})
