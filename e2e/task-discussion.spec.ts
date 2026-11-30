import { test, expect, setupAuth, MOCK_CONFIG } from './fixtures'

const TASK = {
  id: 't1', name: 'Fix login bug', number: 'TSK-001', status: 'Open', type: 'Bug', priority: 'High',
  description: null, dueDate: null, assignee: null, estimatedHours: null, completionPercentage: 25,
  tags: null, modificationDate: null, projectId: 'p1', projectNumber: 'PRJ-001',
  projectName: 'Alpha', relations: [],
}

test('adds a plain-text comment with server-provided author and time', async ({ page }) => {
  await setupAuth(page)
  const entries: Array<Record<string, unknown>> = []
  let savedRequest: Record<string, unknown> | null = null
  await page.route('**/api/project-management/tasks/t1', (route) => route.fulfill({ json: TASK }))
  await page.route('**/api/project-management/tasks/t1/comments', (route) => {
    if (route.request().method() === 'POST') {
      savedRequest = route.request().postDataJSON()
      const entry = {
        id: 'comment-1', type: 'COMMENT', body: savedRequest.body,
        previousStatus: null, newStatus: null, authorName: 'Authenticated User',
        createdAt: '2026-11-30T10:15:00',
      }
      entries.push(entry)
      return route.fulfill({ json: entry })
    }
    return route.fulfill({ json: entries })
  })

  await page.goto('/projects/tasks/t1')
  await expect(page.getByLabel('Add a comment')).toHaveAttribute('maxlength', '5000')
  const comment = '<img src=x onerror=alert(1)>'
  await page.getByLabel('Add a comment').fill(comment)
  await page.getByRole('button', { name: 'Add Comment' }).click()

  await expect(page.getByText(comment, { exact: true })).toBeVisible()
  await expect(page.getByText('Authenticated User')).toBeVisible()
  await expect(page.locator('.timeline img')).toHaveCount(0)
  expect(savedRequest).toMatchObject({ body: comment })
  expect(savedRequest).not.toHaveProperty('author')
  expect(savedRequest?.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/i)
})

test('records close and reopen reasons in the status timeline', async ({ page }) => {
  await setupAuth(page)
  let status = 'Open'
  const entries: Array<Record<string, unknown>> = []
  const statusRequests: Array<Record<string, unknown>> = []
  await page.route('**/api/project-management/tasks/t1', (route) => route.fulfill({ json: { ...TASK, status } }))
  await page.route('**/api/project-management/tasks/t1/comments', (route) => route.fulfill({ json: entries }))
  await page.route('**/api/project-management/tasks/t1/status', (route) => {
    const request = route.request().postDataJSON()
    statusRequests.push(request)
    const previousStatus = status
    status = request.status
    const entry = {
      id: `status-${entries.length + 1}`, type: 'STATUS_CHANGE', body: request.reason ?? null,
      previousStatus, newStatus: status, authorName: 'Authenticated User',
      createdAt: `2026-11-30T10:1${entries.length}:00`,
    }
    entries.push(entry)
    return route.fulfill({ json: entry })
  })

  await page.goto('/projects/tasks/t1')
  await page.getByText('Open').first().click()
  await page.getByRole('option', { name: 'Done' }).click()
  await expect(page.getByLabel('Reason (optional)')).toHaveAttribute('maxlength', '2000')
  await page.getByLabel('Reason (optional)').fill('Acceptance criteria passed.')
  await page.getByRole('button', { name: 'Save Status' }).click()
  await expect(page.getByText('Acceptance criteria passed.')).toBeVisible()
  await expect(page.getByText('Status changed from Open to Done')).toBeVisible()

  await page.getByText('Done').first().click()
  await page.getByRole('option', { name: 'Open' }).click()
  await page.getByLabel('Reason (optional)').fill('A regression needs another fix.')
  await page.getByRole('button', { name: 'Save Status' }).click()

  await expect(page.getByText('Status changed from Done to Open')).toBeVisible()
  await expect(page.getByText('A regression needs another fix.')).toBeVisible()
  expect(statusRequests).toHaveLength(2)
  expect(statusRequests[0]).toMatchObject({ status: 'Done', reason: 'Acceptance criteria passed.' })
  expect(statusRequests[1]).toMatchObject({ status: 'Open', reason: 'A regression needs another fix.' })
  expect(statusRequests[0].idempotencyKey).not.toBe(statusRequests[1].idempotencyKey)
})

test('retries an uncertain status response with the same idempotency key', async ({ page }) => {
  await setupAuth(page)
  let status = 'Open'
  let savedEvent: Record<string, unknown> | null = null
  const requests: Array<Record<string, unknown>> = []
  await page.route('**/api/project-management/tasks/t1', (route) => route.fulfill({ json: { ...TASK, status } }))
  await page.route('**/api/project-management/tasks/t1/comments', (route) => route.fulfill({ json: savedEvent ? [savedEvent] : [] }))
  await page.route('**/api/project-management/tasks/t1/status', (route) => {
    const request = route.request().postDataJSON()
    requests.push(request)
    if (!savedEvent) {
      status = request.status
      savedEvent = {
        id: 'status-1', type: 'STATUS_CHANGE', body: request.reason,
        previousStatus: 'Open', newStatus: status, authorName: 'Authenticated User',
        createdAt: '2026-11-30T10:15:00',
      }
      return route.fulfill({ status: 500, json: { message: 'Response interrupted after saving' } })
    }
    return route.fulfill({ json: savedEvent })
  })

  await page.goto('/projects/tasks/t1')
  await page.getByText('Open').first().click()
  await page.getByRole('option', { name: 'Done' }).click()
  await page.getByLabel('Reason (optional)').fill('Verified.')
  await page.getByRole('button', { name: 'Save Status' }).click()
  await expect(page.getByRole('dialog', { name: 'Change Task Status' })).toBeVisible()
  await page.getByRole('button', { name: 'Save Status' }).click()

  await expect(page.getByText('Status changed from Open to Done')).toBeVisible()
  expect(requests).toHaveLength(2)
  expect(requests[0].idempotencyKey).toBe(requests[1].idempotencyKey)
  expect(page.locator('[aria-label="Task discussion timeline"] li')).toHaveCount(1)
})

test('uses configured task statuses instead of a frontend copy', async ({ page }) => {
  await setupAuth(page, {
    ...MOCK_CONFIG,
    Task: {
      ...MOCK_CONFIG.Task,
      status: { ...MOCK_CONFIG.Task.status, strValues: ['Open', 'Review'] },
    },
  })
  await page.route('**/api/project-management/tasks/t1', (route) => route.fulfill({ json: TASK }))
  await page.route('**/api/project-management/tasks/t1/comments', (route) => route.fulfill({ json: [] }))

  await page.goto('/projects/tasks/t1')
  await page.getByText('Open').first().click()
  await expect(page.getByRole('option', { name: 'Review' })).toBeVisible()
})
