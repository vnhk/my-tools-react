import { test, expect, setupAuth, pageResponse } from './fixtures'

const PROJECT = {
  id: 'p1', name: 'Alpha', number: 'PRJ-001', status: 'Open', priority: 'High',
  description: null, modificationDate: null,
}
const TASK = {
  id: 't1', name: 'Fix login bug', number: 'TSK-001', status: 'Open', type: 'Bug', priority: 'High',
  description: null, dueDate: null, assignee: null, estimatedHours: null, completionPercentage: null,
  tags: null, modificationDate: null, projectId: 'p1', projectNumber: 'PRJ-001',
}

test('project task list can be shown and hidden', async ({ page }) => {
  await setupAuth(page)
  await page.route('**/api/project-management/projects/p1', (route) => route.fulfill({ json: PROJECT }))
  await page.route('**/api/project-management/projects/p1/stats', (route) => route.fulfill({ json: {
    total: 5, open: 1, inProgress: 1, testing: 1, done: 1, canceled: 1, overdue: 0,
  } }))
  await page.route('**/api/project-management/tasks**', (route) => route.fulfill({ json: pageResponse([TASK]) }))

  await page.goto('/projects/p1')
  await expect(page.getByText('Testing', { exact: true })).toBeVisible()
  await expect(page.getByText('Canceled', { exact: true })).toBeVisible()
  const hideButton = page.getByRole('button', { name: 'Hide Tasks' })
  await expect(hideButton).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('cell', { name: /Fix login bug/ })).toBeVisible()

  await hideButton.click()
  await expect(page.getByRole('button', { name: 'Show Tasks' })).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('cell', { name: /Fix login bug/ })).not.toBeVisible()

  await page.getByRole('button', { name: 'Show Tasks' }).click()
  await expect(page.getByRole('cell', { name: /Fix login bug/ })).toBeVisible()
})
