import {budgetEntriesApi, type BudgetEntry} from '../../../api/investments'

// Each entry is a separate request. A later failure must not resubmit confirmed entries.
export async function saveReceipt(entries: Partial<BudgetEntry>[], receipt: File) {
    let saved = 0
    try {
        for (const entry of entries) {
            await budgetEntriesApi.createWithAttachments(entry, [receipt])
            saved++
        }
        return {ok: true, saved} as const
    } catch (error) {
        return {ok: false, saved, error} as const
    }
}
