import {budgetDate} from '../hooks/budgetPeriods'
import type {TimeSeriesPoint, WalletTimeSeriesEntry} from '../../../api/investments'

export type PeriodAgg = 'Monthly' | 'Two-Monthly' | 'Quarterly' | 'Half-Yearly' | 'Yearly'

function addMonthsToDate(dateStr: string, months: number): string {
    const [year, month, day = 1] = dateStr.split('-').map(Number)
    if (!year || !month || !day) return dateStr
    const end = new Date(year, month + months, 0)
    return budgetDate(new Date(year, month + months - 1, Math.min(day, end.getDate())))
}

export function applyPeriodAgg(series: TimeSeriesPoint[], period: PeriodAgg): TimeSeriesPoint[] {
    if (period === 'Monthly' || series.length <= 2) return series
    const stepMonths = period === 'Two-Monthly' ? 2 : period === 'Quarterly' ? 3 : period === 'Half-Yearly' ? 6 : 12

    const sorted = [...series].sort((a, b) => a.date.localeCompare(b.date))
    const result: TimeSeriesPoint[] = []

    // 1. Pick first point
    result.push(sorted[0])
    let lastPickedDate = sorted[0].date
    let targetNextDate = addMonthsToDate(lastPickedDate, stepMonths)

    // 2. Pick next point that is >= targetNextDate
    for (let i = 1; i < sorted.length - 1; i++) {
        if (sorted[i].date >= targetNextDate) {
            result.push(sorted[i])
            lastPickedDate = sorted[i].date
            targetNextDate = addMonthsToDate(lastPickedDate, stepMonths)
        }
    }

    // 3. Always include last point if different
    const last = sorted[sorted.length - 1]
    if (result[result.length - 1].date !== last.date) {
        result.push(last)
    }
    return result
}


export const benchmarks = [
    {key: 'sp500', label: 'S&P 500', color: '#ec4899'},
    {key: 'wig20', label: 'WIG20', color: '#3b82f6'},
    {key: 'fixedDeposit3_5', label: 'Fixed Deposit 3.5%', color: '#d7f63b'},
    {key: 'nasdaq', label: 'NASDAQ-100', color: '#06b6d4'},
    {key: 'dji', label: 'Dow Jones', color: '#a855f7'},
] as const

export type Comparison = typeof benchmarks[number]['key']

export function earningsPoint(point: TimeSeriesPoint) {
    const row = {...point, earnings: point.balance - point.cumDeposit}
    for (const {key} of benchmarks) {
        const value = point[key]
        row[key] = value == null ? null : value - point.cumDeposit
    }
    return row
}

export function aggregateAllWallets(wallets: WalletTimeSeriesEntry[]): WalletTimeSeriesEntry {
    const dates = new Set<string>()
    const byWallet = wallets.map(({series}) => {
        for (const point of series) dates.add(point.date)
        return new Map(series.map(point => [point.date, point]))
    })
    const latest = new Map<number, TimeSeriesPoint>()
    const series = [...dates].sort().map(date => {
        byWallet.forEach((points, index) => {
            const point = points.get(date)
            if (point) latest.set(index, point)
        })
        const rows = [...latest.values()]
        const total: TimeSeriesPoint = {date, balance: 0, cumDeposit: 0}
        for (const row of rows) {
            total.balance += row.balance
            total.cumDeposit += row.cumDeposit
        }
        // An incomplete index cannot be compared against deposits from every wallet.
        for (const {key} of benchmarks) {
            total[key] = rows.every(row => row[key] != null)
                ? rows.reduce((sum, row) => sum + (row[key] ?? 0), 0) : null
        }
        return total
    })
    const last = series[series.length - 1]
    const returnRate = last?.cumDeposit > 0 ? (last.balance - last.cumDeposit) / last.cumDeposit * 100 : 0
    return {walletId: 'aggregated', walletName: 'Aggregated Wallet', isInvestment: true, returnRate, series}
}

export function walletTotals(wallets: WalletTimeSeriesEntry[]) {
    let balance = 0
    let deposits = 0
    for (const {series} of wallets) {
        const last = series[series.length - 1]
        balance += last?.balance ?? 0
        deposits += last?.cumDeposit ?? 0
    }
    const profit = balance - deposits
    return {balance, deposits, profit, rate: deposits > 0 ? profit / deposits * 100 : 0}
}
