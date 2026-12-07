import {expect, loginViaApi, test} from '../fixtures'

test.describe('Mobile quick budget presets', () => {
    test.beforeEach(async ({page}) => {
        await page.setViewportSize({width: 360, height: 800})
        await loginViaApi(page)
        await page.goto('/invest-track/mobile/quick-budget')
    })

    for (const name of ['Train Ticket', 'Taxi', 'Bus Ticket']) {
        test(`${name} opens a card expense without tags`, async ({page}) => {
            await page.getByRole('button', {name: `${name} - Card`, exact: true}).click()
            const dialog = page.getByRole('dialog', {name: 'Quick Add Entry'})
            await expect(dialog.getByLabel('Name', {exact: true})).toHaveValue(name)
            await expect(dialog.getByLabel('Tags', {exact: true})).toHaveCount(0)
            await expect(dialog).toContainText('Card')
            await expect(dialog).toContainText('PLN')
            await expect(page.locator('body')).toBeVisible()
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
        })
    }

    test('preset values do not leak into the next form', async ({page}) => {
        await page.getByRole('button', {name: 'Spanish Lesson', exact: true}).click()
        await expect(page.getByRole('dialog')).toContainText('EUR')
        await page.getByRole('button', {name: 'Cancel', exact: true}).click()
        await page.getByRole('button', {name: 'Shopping - Card', exact: true}).click()
        const dialog = page.getByRole('dialog')
        await expect(dialog.getByLabel('Name', {exact: true})).toHaveValue('Shopping')
        await expect(dialog.locator('input[inputmode="decimal"]')).toHaveValue('0')
        await expect(dialog).toContainText('PLN')
        await expect(dialog.getByLabel('Tags', {exact: true})).toHaveCount(0)
    })
})
