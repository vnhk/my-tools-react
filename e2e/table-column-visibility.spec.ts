import { expect, pageResponse, setupAuth, test } from './fixtures'

const PROJECT = {
  id: 'p1', name: 'Alpha Project', number: 'PRJ-001', status: 'Open', priority: 'High',
  description: null, modificationDate: null,
}
const TASK = {
  id: 't1', name: 'Fix login bug', number: 'TSK-001', status: 'Open', type: 'Bug', priority: 'High',
  description: null, dueDate: null, assignee: null, estimatedHours: null, completionPercentage: null,
  tags: null, modificationDate: null, projectId: 'p1', projectNumber: 'PRJ-001',
}

test('column visibility persists, resets to defaults, and stays isolated by table', async ({ page }) => {
  await setupAuth(page)
  await page.route('**/api/project-management/projects**', route => route.fulfill({ json: pageResponse([PROJECT]) }))
  await page.route('**/api/project-management/tasks**', route => route.fulfill({ json: pageResponse([TASK]) }))

  await page.goto('/projects')
  await expect(page.getByRole('cell', { name: 'PRJ-001' })).toBeVisible()
  await page.getByRole('button', { name: 'Columns' }).click()
  await page.getByRole('checkbox', { name: 'Number' }).uncheck()
  await expect(page.getByRole('columnheader', { name: 'Number' })).toHaveCount(0)
  await expect(page.getByRole('cell', { name: 'PRJ-001' })).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('cell', { name: 'Alpha Project' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Number' })).toHaveCount(0)

  await page.goto('/projects/all-tasks')
  await expect(page.getByRole('cell', { name: 'Fix login bug' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Number' })).toBeVisible()

  await page.goBack()
  await expect(page.getByRole('cell', { name: 'Alpha Project' })).toBeVisible()
  await page.getByRole('button', { name: 'Columns' }).click()
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(page.getByRole('columnheader', { name: 'Number' })).toBeVisible()
})
