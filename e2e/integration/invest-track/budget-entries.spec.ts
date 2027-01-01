import {apiRequest, BACKEND_URL, expect, test} from '../fixtures'

test.describe('Invest Track — Budget Entries integration', () => {
    test('create budget entry, verify it appears, then delete it', async ({authedPage: page}) => {
        await page.goto('/invest-track/budget')

        await page.getByRole('button', {name: /\+ New Entry/i}).click()

        const create = page.getByRole('dialog', {name: 'New Entry'})
        await create.getByLabel('Category').fill('E2ECategory')
        await create.getByLabel('Name').fill('E2EBudgetEntry')
        await create.getByLabel('Value').fill('99')
        await create.getByLabel('Tags').fill('E2EBudgetTag, E2ESecondTag')
        await expect(create.getByLabel('Date')).toHaveValue(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/)

        const saveResponse = page.waitForResponse(
            r => r.url().includes('/invest-track/budget-entries') && r.request().method() === 'POST',
        )
        // Saving triggers an async reload of the entry list; the tree (and what
        // "Expand All" expands) is built from that list, so wait for the reload's
        // GET to land too — otherwise "Expand All" can fire against the stale,
        // pre-save tree and leave the new category collapsed.
        const reloadResponse = page.waitForResponse(
            r => r.url().includes('/invest-track/budget-entries') && r.request().method() === 'GET',
        )
        await page.getByRole('button', {name: 'Save'}).click()
        const resp = await saveResponse
        const respBody = await resp.text()
        expect(resp.status(), `POST /invest-track/budget-entries failed [${resp.status()}]: ${respBody}`).toBeLessThan(300)
        await reloadResponse

        await expect(page.getByRole('dialog')).not.toBeVisible()

        await page.getByRole('button', {name: 'Expand All'}).click()
        await expect(page.getByText('E2EBudgetEntry')).toBeVisible()
        await expect(page.getByTitle(/E2EBudgetTag/)).toContainText('E2ESecondTag')

        await page.getByTitle('Toggle Filters').click()
        await page.getByRole('checkbox', {name: 'E2ECategory'}).check()
        const tagsFilter = page.getByRole('textbox', {name: 'Tags'})
        await tagsFilter.fill('E2ENonexistentTag')
        await tagsFilter.press('Enter')
        await expect(page.getByText('E2EBudgetEntry')).not.toBeVisible()

        await tagsFilter.fill('E2EBudgetTag')
        await tagsFilter.press('Enter')
        await expect(page.getByTitle(/E2EBudgetTag/)).toBeVisible()
        await page.getByTitle('Toggle Filters').click()

        await page.getByText('E2EBudgetEntry').click()
        const writes: string[] = []
        page.on('request', request => {
            if (request.method() === 'PUT' && request.url().includes('/budget-entries/')) writes.push(request.url())
        })
        await page.getByRole('button', {name: 'Bulk Update'}).click()
        const bulk = page.getByRole('dialog', {name: 'Bulk Update'})
        await bulk.getByRole('button', {name: 'Save'}).click()
        await expect(page.getByRole('alert').filter({hasText: 'Select a field'})).toBeVisible()
        await expect(bulk).toBeVisible()
        expect(writes).toEqual([])
        await bulk.getByRole('button', {name: 'Cancel'}).click()
        const message = page.waitForEvent('dialog').then(async dialog => {
            await dialog.accept()
            return dialog.message()
        })
        await page.getByRole('button', {name: 'Delete'}).first().click()
        expect(await message).not.toContain('attachment')
        await expect(page.getByText('E2EBudgetEntry')).not.toBeVisible()
    })

    test('canceling the attachment warning preserves the entry and its file', async ({authedPage: page, token}) => {
        const name = 'Receipt ' + Date.now()
        const path = '/api/invest-track/budget-entries'
        const created = await apiRequest(page.request, 'POST', path, token, {
            name, category: 'E2ECategory', value: 42, currency: 'PLN', paymentMethod: 'Cash',
            entryDate: new Date().toISOString().slice(0, 10), entryType: 'Expense', isRecurring: false,
        })
        expect(created.ok()).toBeTruthy()
        const entry = path + '/' + (await created.json()).id
        try {
            const upload = await page.request.post(BACKEND_URL + entry + '/attachments', {
                headers: {Authorization: 'Bearer ' + token},
                multipart: {files: {name: 'receipt.txt', mimeType: 'text/plain', buffer: Buffer.from('receipt')}},
            })
            expect(upload.ok()).toBeTruthy()
            await page.goto('/invest-track/budget')
            await expect(page.getByRole('button', {name: 'Add entry to E2ECategory'}).first()).toBeVisible()
            await page.getByRole('button', {name: 'Expand All'}).click()
            await page.getByText(name, {exact: true}).click()
            const warning = page.waitForEvent('dialog').then(async dialog => {
                await dialog.dismiss()
                return dialog.message()
            })
            await page.getByRole('button', {name: 'Delete', exact: true}).click()
            expect(await warning).toContain('permanently delete 1 attachment')
            await expect(page.getByText(name, {exact: true})).toBeVisible()
            const summary = await apiRequest(page.request, 'GET', entry + '/attachments', token)
            expect((await summary.json()).attachments).toHaveLength(1)
        } finally {
            await apiRequest(page.request, 'DELETE', entry, token)
        }
    })
})
