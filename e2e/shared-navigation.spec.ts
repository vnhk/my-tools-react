import { test, expect, setupAuth, pageResponse } from './fixtures'

test('desktop cards open the spreadsheet list and note editor', async ({ page }) => {
  await setupAuth(page)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.route('**/api/spreadsheet**', route => route.fulfill({ json: [] }))
  await page.route('**/api/canvas**', route => route.fulfill({ json: pageResponse([]) }))
  await page.goto('/home')
  await page.getByRole('button', { name: /^Spreadsheets/ }).click()
  await expect(page).toHaveURL(/\/spreadsheet$/)
  await expect(page.getByRole('button', { name: 'New Spreadsheet' })).toBeVisible()
  await page.goBack()
  await page.getByRole('button', { name: /^Notepad/ }).click()
  await expect(page).toHaveURL(/\/canvas$/)
  await expect(page.getByRole('button', { name: 'New Page' })).toBeVisible()
})

test('phone shortcuts update after resize', async ({ page }) => {
  await setupAuth(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/home')
  await expect(page.getByRole('button', { name: /^Body & Health/ })).toBeVisible()
  const scan = page.getByRole('button', { name: /^Scan Receipt/ })
  await expect(scan).toBeVisible()
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(scan).toHaveCount(0)
})

for (const tv of [false, true]) {
  test('QR login pairs a room only on TV, tv=' + tv, async ({ page }) => {
    await page.route('**/api/config', route => route.fulfill({ json: {} }))
    const requests: { roomId?: string }[] = []
    await page.route('**/api/auth/qr/generate', route => {
      requests.push(route.request().postDataJSON())
      return route.fulfill({ json: { uuid: 1, pollToken: 'test', number: 7, qrImage: '' } })
    })
    await page.route('**/api/auth/qr/poll**', route => route.fulfill({ status: 410, json: {} }))
    await page.goto(tv ? '/login-tv' : '/login')
    if (!tv) await page.getByRole('button', { name: 'QR Code' }).click()
    await expect(page.getByText('07', { exact: true })).toBeVisible()
    expect(requests.length).toBeGreaterThan(0)
    expect(requests.every(item => Boolean(item.roomId) === tv)).toBe(true)
    await expect(page.getByText('QR code expired.')).toBeVisible()
    await page.getByRole('button', { name: 'Generate New' }).click()
    await expect(page.getByText('07', { exact: true })).toBeVisible()
  })
}

test('QR login number has an accessible label and validates the range before submission', async ({ page }) => {
  await setupAuth(page)
  const numbers: string[] = []
  await page.route('**/api/auth/qr/confirm**', route => {
    numbers.push(new URL(route.request().url()).searchParams.get('number') ?? '')
    return route.fulfill({ json: { message: 'Confirmed' } })
  })
  await page.goto('/accept-login/123')
  const number = page.getByLabel('Number (01–99)')
  await number.fill('100')
  await page.getByRole('button', { name: 'Confirm Login' }).click()
  await expect(number).toBeFocused()
  await number.fill('07')
  await number.press('Enter')
  await expect(page.getByText('Login confirmed!', { exact: true })).toBeVisible()
  expect(numbers).toEqual(['7'])
})

test('Enter in a shared creation dialog validates and locks the pending action', async ({ page }) => {
  await setupAuth(page)
  let calls = 0
  let release!: () => void
  const wait = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/spreadsheet**', async route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: [] })
    calls++
    await wait
    await route.fulfill({ status: 400, json: {} })
  })
  await page.goto('/spreadsheet')
  await page.getByRole('button', { name: 'New Spreadsheet' }).click()
  const dialog = page.getByRole('dialog', { name: 'New Spreadsheet' })
  const name = dialog.getByLabel('Name', { exact: true })
  await name.press('Enter')
  await expect(dialog.getByRole('alert')).toHaveText('Name is required')
  await name.fill('Budget')
  await name.press('Enter')
  try {
    await expect(dialog.getByRole('button', { name: 'Create' })).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeVisible()
  } finally { release() }
  await expect(name).toBeEnabled()
  expect(calls).toBe(1)
})

test('collapsed sidebar keeps named links and module index highlights its first tab', async ({ page }) => {
  await setupAuth(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/ebook**', route => route.fulfill({ json: [] }))
  await page.goto('/home')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Ebook' }).click()
  const tabs = page.getByRole('navigation', { name: 'Ebook' })
  await expect(tabs.getByRole('link', { name: 'Not Learned Words' })).toHaveAttribute('aria-current', 'true')
  await tabs.getByRole('link', { name: 'Ebooks' }).click()
  await expect(tabs.getByRole('link', { name: 'Ebooks' })).toHaveAttribute('aria-current', 'page')
})

test('an empty label scan shows an error and lets the user retry the same file', async ({page}) => {
  await setupAuth(page)
  let attempts = 0
  await page.route('**/api/cook-book/ingredients**', route => {
    if (route.request().url().endsWith('/scan-nutrition-table')) {
      return route.fulfill({ json: attempts++ ? { name: 'Yogurt' } : [] })
    }
    return route.fulfill({ json: pageResponse([]) })
  })
  await page.goto('/cook-book/ingredients')
  const input = page.locator('input[type=file][capture=environment]')
  const file = { name: 'label.png', mimeType: 'image/png', buffer: Buffer.from('mock') }
  await input.setInputFiles(file)
  await expect(page.getByText('No nutrition data found. Try a clearer photo.')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await input.setInputFiles(file)
  await expect(page.getByRole('dialog', { name: 'Scanned Ingredient' })).toBeVisible()
})

test('the next autosave includes edits made after the session loaded', async ({page}) => {
  await setupAuth(page)
  await page.clock.install()
  const saved: string[] = []
  await page.route('**/api/interview/sessions/example', route => {
    const initial = { id: 'example', status: 'IN_PROGRESS', candidateName: 'Alex', notes: 'Initial notes' }
    if (route.request().method() === 'PUT') saved.push(route.request().postDataJSON().notes)
    return route.fulfill({ json: initial })
  })
  await page.goto('/interview/sessions/example')
  const notes = page.getByLabel('Interview Notes')
  await expect(notes).toHaveValue('Initial notes')
  await notes.fill('Latest notes')
  await page.clock.fastForward(120_000)
  await expect.poll(() => saved).toEqual(['Latest notes'])
})

test('manual interview saves keep answers and autosave resumes after a failed completion', async ({page}) => {
  await setupAuth(page)
  await page.clock.install()
  const saved: unknown[] = []
  await page.route('**/api/interview/sessions/failed-completion', route => {
    const initial = {
      id: 'failed-completion', status: 'IN_PROGRESS', candidateName: 'Alex', notes: '',
      sessionQuestions: [{id: 'q', questionNumber: 1, maxPoints: 5, answerStatus: 'NOT_ASKED'}],
    }
    if (route.request().method() === 'GET') return route.fulfill({json: initial})
    const update = route.request().postDataJSON()
    if (update.status === 'COMPLETED') return route.fulfill({status: 503})
    saved.push(update)
    return route.fulfill({json: {...initial, ...update}})
  })
  await page.goto('/interview/sessions/failed-completion')
  await page.getByLabel('Interview Notes').fill('First notes')
  await page.getByRole('button', {name: 'Correct', exact: true}).click()
  await page.getByLabel('Question 1 score').fill('3')
  await page.getByLabel('Question 1 notes').fill('Good explanation')
  await page.getByRole('button', {name: 'Save', exact: true}).click()
  await expect(page.getByText('Session saved.')).toBeVisible()
  const answer = {id: 'q', score: 3, notes: 'Good explanation', answerStatus: 'CORRECT'}
  const first = {notes: 'First notes', sessionQuestions: [answer], sessionCodingTasks: []}
  expect(saved).toEqual([first])
  await page.getByRole('button', {name: 'Complete Interview'}).click()
  await expect(page.getByText('Failed to complete interview')).toBeVisible()
  await page.getByLabel('Interview Notes').fill('Later notes')
  await page.clock.fastForward(120_000)
  await expect.poll(() => saved).toEqual([first, {...first, notes: 'Later notes'}])
})
