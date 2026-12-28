import {expect, loginViaApi, test} from '../fixtures'

test.describe('Mobile quick budget presets', () => {
    test.use({timezoneId: 'Europe/Warsaw'})

    test.beforeEach(async ({page}) => {
        await page.setViewportSize({width: 360, height: 800})
        await loginViaApi(page)
        await page.goto('/invest-track/mobile/quick-budget')
    })

    for (const name of ['Train Ticket', 'Taxi', 'Bus Ticket']) {
        test(`${name} opens a card expense without tags`, async ({page}) => {
            await page.getByRole('button', {name: `${name} - Card`, exact: true}).click()
            const dialog = page.getByRole('dialog', {name: 'Quick Add Entry'})
            await expect(dialog.getByLabel(/Name/i)).toHaveValue(name)
            await expect(dialog.getByLabel('Tags', {exact: true})).toHaveCount(0)
            await expect(dialog).toContainText('Card')
            await expect(dialog).toContainText('PLN')
            await expect(page.locator('body')).toBeVisible()
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
        })
    }

    test('opening a new preset after local midnight refreshes the date', async ({page}) => {
        await page.clock.setFixedTime(new Date('2026-01-01T22:58:00Z'))
        const preset = page.getByRole('button', {name: 'Food - Card', exact: true})
        const dialog = page.getByRole('dialog', {name: 'Quick Add Entry'})
        await preset.click()
        await expect(dialog.getByLabel(/Date/i)).toHaveValue('2026-01-01')
        await dialog.getByRole('button', {name: 'Cancel'}).click()
        await page.clock.setFixedTime(new Date('2026-01-01T23:03:00Z'))
        await preset.click()
        await expect(dialog.getByLabel(/Date/i)).toHaveValue('2026-01-02')
    })

    test('preset values do not leak into the next form', async ({page}) => {
        await page.getByRole('button', {name: 'Spanish Lesson', exact: true}).click()
        await expect(page.getByRole('dialog')).toContainText('EUR')
        await page.getByRole('button', {name: 'Cancel', exact: true}).click()
        await page.getByRole('button', {name: 'Shopping - Card', exact: true}).click()
        const dialog = page.getByRole('dialog')
        await expect(dialog.getByLabel(/Name/i)).toHaveValue('Shopping')
        await expect(dialog.locator('input[inputmode="decimal"]')).toHaveValue('0')
        await expect(dialog).toContainText('PLN')
        await expect(dialog.getByLabel('Tags', {exact: true})).toHaveCount(0)
    })
})
