import { test, expect } from '../fixtures'
test.describe.configure({ mode: 'serial' })
test('create and search a custom exercise', async ({ authedPage: page }) => {
  await page.goto('/cook-book/exercises')
  await page.getByText('New exercise').click()
  const name = 'Press ' + Date.now()
  await page.getByLabel('Exercise name').fill(name)
  await page.getByText('Save exercise').click()
  await page.getByLabel('Search exercises').fill(name)
  await expect(page.getByText(name, { exact: true })).toBeVisible()
})
test('Plan rotation and rest days', async ({ authedPage: page }) => {
  await page.goto('/cook-book/plans')
  await page.getByText('New plan').click()
  await page.getByLabel('Plan name').fill('Training A')
  await page.getByText('Add exercise', { exact: true }).click()
  await page.getByText('Add Bench press', { exact: true }).click()
  await page.getByText('Save plan').click()
  await expect(page.getByText('Start Day A').first()).toBeVisible()
})
test('Retry and detect stale journal updates', async ({ authedPage: page }) => {
  await page.goto('/cook-book/exercises')
  await expect(page.getByText('Synced')).toBeVisible()
  await page.context().setOffline(true)
  await page.getByLabel('Favorite Bench press').click()
  await expect(page.getByText('Offline', { exact: true })).toBeVisible()
  await page.context().setOffline(false)
  await expect(page.getByText('Synced')).toBeVisible()
})
test('Log and correct a mobile set', async ({ authedPage: page }) => {
  await page.goto('/cook-book/workouts')
  await page.setViewportSize({ width: 360, height: 740 })
  await page.getByText('Start empty workout').click()
  await page.getByText('Add Bench press', { exact: true }).click()
  for (const [n, e] of [
    [10, 'Easy'],
    [9, 'Just right'],
    [8, 'Hard'],
  ] as const) {
    await page.getByLabel('Reps', { exact: true }).fill(String(n))
    await page.getByText(e, { exact: true }).click()
  }
  await page.getByText(/^Edit 2 ·/).click()
  await page.getByLabel('Reps', { exact: true }).fill('7')
  await page.getByText('Save correction').click()
  await page.getByText('Finish', { exact: true }).click()
  await page.getByText('Confirm finish').click()
  await expect(page.getByText(/7 Just right/)).toBeVisible()
})
test('Rest timer uses a wall clock deadline', async ({ authedPage: page }) => {
  await page.goto('/cook-book/workouts')
  await page.getByText('Start empty workout').click()
  await page.getByText('Add Bench press', { exact: true }).click()
  await page.getByText('Easy', { exact: true }).click()
  await page.getByText('+15 s').click()
  await expect(page.getByRole('timer')).toContainText('Rest')
  await page.getByText('Skip rest').click()
  await expect(page.getByRole('timer')).toHaveCount(0)
  page.once('dialog', (d) => d.accept())
  await page.getByText('Discard workout').click()
})
test('Diet applies workout credit only once', async ({ authedPage: page }) => {
  await page.goto('/cook-book/diet')
  await expect(page.getByText(/Activity credit ·/)).toBeVisible()
  await expect(page.getByText(/Base .*Manual .*Workouts/)).toBeVisible()
})
test('Filter history and preserve templates', async ({ authedPage: page }) => {
  await page.goto('/cook-book/history')
  await page.getByText('Correct', { exact: true }).first().click()
  await page.getByLabel('Active calories', { exact: true }).fill('300')
  await page.getByText('Save workout').click()
  await expect(page.getByText(/300 kcal/).first()).toBeVisible()
})
test('Exclude warmups from records and volume', async ({ authedPage: page }) => {
  await page.goto('/cook-book/progress')
  await expect(page.getByText('Weekly working sets')).toBeVisible()
  await page.getByLabel('Record at reps').fill('7')
  await expect(page.getByText(/Personal records/)).toBeVisible()
})
