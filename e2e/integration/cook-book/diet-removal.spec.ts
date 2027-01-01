import { apiRequest, expect, test } from '../fixtures'
import type { DietDayDto } from '../../../src/api/cookBook'

test('removed food stays out of daily totals and copied meals after reload', async ({ authedPage: page, token }) => {
  const date = '2031-02-13'
  const path = '/api/cook-book/diet/day/' + date
  const name = 'Removed snack ' + Date.now()
  const added = await apiRequest(page.request, 'POST', path + '/meals/SNACK/items', token, {
    description: name, kcal: 120,
  })
  expect(added.ok()).toBeTruthy()
  const before: DietDayDto = await added.json()
  await page.goto('/cook-book/diet?date=' + date)
  const remove = page.getByRole('button', { name: 'Remove ' + name, exact: true })
  const deleted = page.waitForResponse(r => r.url().includes(path + '/items/') && r.request().method() === 'DELETE')
  await remove.click()
  const response = await deleted
  expect(response.ok()).toBeTruthy()
  expect((await response.json()).totalKcal).toBeCloseTo(before.totalKcal - 120)
  await expect(remove).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('Snack', { exact: true }).first()).toBeVisible()
  await expect(remove).toHaveCount(0)
  const copy = await apiRequest(page.request, 'POST', path + '/meals/LUNCH/copy?sourceType=SNACK&sourceDate=' + date, token)
  expect(copy.ok()).toBeTruthy()
  const day: DietDayDto = await copy.json()
  expect(day.meals.flatMap(meal => meal.items.map(item => item.displayName))).not.toContain(name)
})
