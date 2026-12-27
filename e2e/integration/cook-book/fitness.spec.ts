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
