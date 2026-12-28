import {budgetEntriesApi, type BudgetEntry} from '../../api/investments'
import {localDate} from '../../utils/localDate'

export function newBudgetEntry(values: Partial<BudgetEntry> = {}): Partial<BudgetEntry> {
    return {
        name: '', category: null, entryDate: localDate(), currency: 'PLN', value: 0,
        paymentMethod: 'Card', entryType: 'Expense', isRecurring: false, ...values,
    }
}

export function saveBudgetEntry(entry: Partial<BudgetEntry>, files: File[]) {
    if (entry.id) {
        return files.length ? budgetEntriesApi.updateWithAttachments(entry.id, entry, files)
            : budgetEntriesApi.update(entry.id, entry)
    }
    return files.length ? budgetEntriesApi.createWithAttachments(entry, files) : budgetEntriesApi.create(entry)
}
