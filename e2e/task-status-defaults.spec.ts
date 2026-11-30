import { test, expect, setupAuth, pageResponse } from './fixtures'

const TASK = {
  id: 't1', name: 'Active task', number: 'PRJ-001-0001', status: 'Open', type: 'Task', priority: 'Medium',
  description: null, dueDate: null, assignee: null, estimatedHours: null, completionPercentage: null,
  tags: null, modificationDate: null, projectId: 'p1', projectNumber: 'PRJ-001',
}

const statusesFrom = (url: string) => new URL(url).searchParams.getAll('status')

test('all tasks defaults to active statuses and reset restores them', async ({ page }) => {
  await setupAuth(page)
  const requestedStatuses: string[][] = []
  await page.route('**/api/project-management/tasks**', (route) => {
    requestedStatuses.push(statusesFrom(route.request().url()))
    return route.fulfill({ json: { ...pageResponse([TASK]), totalElements: 30, totalPages: 2 } })
  })

  await page.goto('/projects/all-tasks')
  await expect.poll(() => requestedStatuses.at(-1)).toEqual(['Open', 'In Progress', 'Testing'])
  await page.getByRole('button', { name: 'Toggle Filters' }).click()
  await expect(page.getByRole('checkbox', { name: 'Open' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'In Progress' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Testing' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Done' })).not.toBeChecked()

  await page.getByRole('checkbox', { name: 'Open' }).uncheck()
  await expect.poll(() => requestedStatuses.at(-1)).toEqual(['In Progress', 'Testing'])
  await page.getByRole('button', { name: /Clear/ }).click()
  await expect.poll(() => requestedStatuses.at(-1)).toEqual(['Open', 'In Progress', 'Testing'])

  await page.getByRole('columnheader', { name: /Name/ }).click()
  await expect.poll(() => requestedStatuses.at(-1)).toEqual(['Open', 'In Progress', 'Testing'])
  await page.getByRole('button', { name: '›' }).click()
  await expect.poll(() => requestedStatuses.at(-1)).toEqual(['Open', 'In Progress', 'Testing'])
})

test('explicit status links are preserved in both task views', async ({ page }) => {
  await setupAuth(page)
  const allTaskStatuses: string[][] = []
  const projectTaskQueries: URLSearchParams[] = []
  await page.route('**/api/project-management/tasks**', (route) => {
    const url = route.request().url()
    const statuses = statusesFrom(url)
    if (new URL(url).searchParams.has('projectId')) projectTaskQueries.push(new URL(url).searchParams)
    else allTaskStatuses.push(statuses)
    return route.fulfill({ json: { ...pageResponse([TASK]), totalElements: 30, totalPages: 2 } })
  })
  await page.route('**/api/project-management/projects/p1', (route) => route.fulfill({ json: {
    id: 'p1', name: 'Alpha', number: 'PRJ-001', status: 'Open', priority: 'High', description: null,
  } }))
  await page.route('**/api/project-management/projects/p1/stats', (route) => route.fulfill({ json: { total: 1, open: 1, inProgress: 0, testing: 0, done: 0, canceled: 0, overdue: 0 } }))

  await page.goto('/projects/all-tasks?status=Done')
  await expect.poll(() => allTaskStatuses.at(-1)).toEqual(['Done'])
  await page.getByRole('button', { name: 'Toggle Filters' }).click()
  await expect(page.getByRole('checkbox', { name: 'Done' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Open' })).not.toBeChecked()

  await page.goto('/projects/p1')
  await expect.poll(() => projectTaskQueries.at(-1)?.getAll('status')).toEqual(['Open', 'In Progress', 'Testing'])
  expect(projectTaskQueries.at(-1)?.get('projectId')).toBe('p1')
  await page.getByRole('button', { name: 'Toggle Filters' }).click()
  await expect(page.getByRole('checkbox', { name: 'Open' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'In Progress' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Testing' })).toBeChecked()
  await page.getByRole('checkbox', { name: 'Open' }).uncheck()
  await expect.poll(() => projectTaskQueries.at(-1)?.getAll('status')).toEqual(['In Progress', 'Testing'])
  await page.getByRole('button', { name: /Clear/ }).click()
  await expect.poll(() => projectTaskQueries.at(-1)?.getAll('status')).toEqual(['Open', 'In Progress', 'Testing'])
  await page.getByRole('columnheader', { name: /Name/ }).click()
  await expect.poll(() => projectTaskQueries.at(-1)?.getAll('status')).toEqual(['Open', 'In Progress', 'Testing'])
  await page.getByRole('button', { name: '›' }).click()
  await expect.poll(() => projectTaskQueries.at(-1)?.getAll('status')).toEqual(['Open', 'In Progress', 'Testing'])

  await page.goto('/projects/p1?status=Canceled')
  await expect.poll(() => projectTaskQueries.at(-1)?.getAll('status')).toEqual(['Canceled'])
  expect(projectTaskQueries.at(-1)?.get('projectId')).toBe('p1')
  await page.getByRole('button', { name: 'Toggle Filters' }).click()
  await expect(page.getByRole('checkbox', { name: 'Canceled' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Open' })).not.toBeChecked()
  expect(new URLSearchParams(page.url().split('?')[1]).get('status')).toBe('Canceled')
})
