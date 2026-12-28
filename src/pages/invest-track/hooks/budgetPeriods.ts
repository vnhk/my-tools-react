import {localDate} from '../../../utils/localDate'
export interface BudgetPeriod {
    from?: string
    to?: string
}

// The start and end dates are inclusive in both APIs.
export function budgetPeriods({from, to}: BudgetPeriod, today = localDate()): BudgetPeriod[] {
    const anchor = to || (from && from > today ? from : today)
    const [year, month] = anchor.split('-').map(Number)
    const first = anchor.slice(0, 7) + '-01'
    if (from && to && from > to) return []
    const periods: BudgetPeriod[] = [{
        from: from && from > first ? from : first,
        to: to || localDate(new Date(year, month, 0)),
    }]
    if (!from || from < first) {
        periods.push({from, to: localDate(new Date(year, month - 1, 0))})
    }
    // A cleared upper bound also includes future-dated entries.
    if (!to) periods.push({from: localDate(new Date(year, month, 1))})
    return periods
}

// Bound placeholder rendering for open-ended or multi-year searches.
export function pendingMonthCount({from, to}: BudgetPeriod, firstLoaded: boolean) {
    if (!from || !to) return 6
    const monthIndex = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7))
    const count = monthIndex(to) - monthIndex(from) + (firstLoaded ? 0 : 1)
    return Math.max(0, Math.min(12, count))
}
