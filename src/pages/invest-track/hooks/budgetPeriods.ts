export interface BudgetPeriod {
    from?: string
    to?: string
}

export function budgetDate(date: Date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

// The start and end dates are inclusive in both APIs.
export function budgetPeriods({from, to}: BudgetPeriod, today = budgetDate(new Date())): BudgetPeriod[] {
    const anchor = to || (from && from > today ? from : today)
    const [year, month] = anchor.split('-').map(Number)
    const first = anchor.slice(0, 7) + '-01'
    if (from && to && from > to) return []
    const periods: BudgetPeriod[] = [{
        from: from && from > first ? from : first,
        to: to || budgetDate(new Date(year, month, 0)),
    }]
    if (!from || from < first) {
        periods.push({from, to: budgetDate(new Date(year, month - 1, 0))})
    }
    // A cleared upper bound also includes future-dated entries.
    if (!to) periods.push({from: budgetDate(new Date(year, month, 1))})
    return periods
}

// Bound placeholder rendering for open-ended or multi-year searches.
export function pendingMonthCount({from, to}: BudgetPeriod, firstLoaded: boolean) {
    if (!from || !to) return 6
    const monthIndex = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7))
    const count = monthIndex(to) - monthIndex(from) + (firstLoaded ? 0 : 1)
    return Math.max(0, Math.min(12, count))
}
