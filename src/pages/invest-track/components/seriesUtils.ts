import type {TimeSeriesPoint} from '../../../api/investments'

type PeriodAgg = 'Monthly' | 'Two-Monthly' | 'Quarterly' | 'Half-Yearly' | 'Yearly'

function addMonthsToDate(dateStr: string, months: number): string {
    const parts = dateStr.split('-').map(Number)
    if (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
        const year = parts[0]
        const month = parts[1] - 1
        const day = parts[2] || 1
        const d = new Date(year, month + months, day)
        const y = d.getFullYear()
        const m = String(d.getMonth() + 1).padStart(2, '0')
        const dd = String(d.getDate()).padStart(2, '0')
        return `${y}-${m}-${dd}`
    }
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return dateStr
    d.setMonth(d.getMonth() + months)
    return d.toISOString().slice(0, 10)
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

