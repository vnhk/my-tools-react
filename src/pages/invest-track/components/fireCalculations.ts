import type {TimeSeriesPoint} from '../../../api/investments'
import {applyPeriodAgg} from './seriesUtils'

export const FIRE_STAGE_PCTS = [1, 2, 5, 10, 25, 35, 50, 60, 70, 75, 80, 100]
export const FIRE_STAGE_NAMES = [
    'Initial Spark', 'First Milestone', 'Early Growth', 'Momentum Phase',
    'Quarter Mark', 'Steady Path', 'Halfway There', 'Comfort Zone',
    'Strong Position', 'Three-Quarters Mark', 'Lean FIRE', 'Full FIRE',
]

// ── FIRE maths ────────────────────────────────────────────────────────────────

export function futureValue(current: number, monthly: number, rate: number, months: number): number {
    if (Math.abs(rate) < 1e-12) return current + monthly * months
    const factor = Math.pow(1 + rate, months)
    return current * factor + monthly * ((factor - 1) / rate)
}

export function computeMonthlyReturn(balance: number, deposits: number, monthsSpan: number, investTwr?: number): number {
    const years = monthsSpan / 12
    if (years > 0 && investTwr != null && !isNaN(investTwr) && investTwr !== 0) {
        const twrDec = investTwr / 100
        if (twrDec > -1) {
            const annualReturn = Math.pow(1 + twrDec, 1 / years) - 1
            return Math.pow(1 + annualReturn, 1 / 12) - 1
        }
    }
    if (deposits <= 0 || balance <= 0 || monthsSpan <= 0) return 0
    const multiplier = balance / deposits
    const annualReturn = Math.pow(multiplier, 1 / years) - 1
    return Math.pow(1 + annualReturn, 1 / 12) - 1
}

export function estimateMonthsToTarget(
    investCurrent: number, savingsCurrent: number,
    monthlyInvest: number, monthlySavings: number,
    monthlyReturn: number, savingsMonthlyReturn: number, target: number,
): number {
    if (investCurrent + savingsCurrent >= target) return 0
    let low = 0, high = 1200
    for (let i = 0; i < 80; i++) {
        const mid = (low + high) / 2
        const fv = futureValue(investCurrent, monthlyInvest, monthlyReturn, mid)
            + futureValue(savingsCurrent, monthlySavings, savingsMonthlyReturn, mid)
        if (fv >= target) high = mid
        else low = mid
    }
    const fv = futureValue(investCurrent, monthlyInvest, monthlyReturn, high)
        + futureValue(savingsCurrent, monthlySavings, savingsMonthlyReturn, high)
    return fv < target - 0.5 ? Infinity : high
}

export function formatMonths(months: number): string {
    if (!isFinite(months) || months > 1200) return 'Long term'
    const m = Math.ceil(months)
    if (m <= 0) return '—'
    const yrs = Math.floor(m / 12)
    const rem = m % 12
    if (yrs > 0 && rem > 0) return `${yrs} yr ${rem} mos`
    if (yrs > 0) return `${yrs} yr`
    return `${rem} mos`
}
export function computeFireChartData(
    investBalance: number,
    savingsBalance: number,
    monthlyInvest: number,
    savingsMonthly: number,
    monthlyReturn: number,
    savingsMonthlyReturn: number,
    yearsToProject: number,
    historicalSeries?: TimeSeriesPoint[],
) {
    const invest80 = monthlyInvest * 0.8
    const invest120 = monthlyInvest * 1.2
    const currentNetWorth = Math.round(investBalance + savingsBalance)

    const points: Array<{
        label: string
        isProjection?: boolean
        'Actual Net Worth'?: number | null
        'Actual Deposits'?: number | null
        Baseline?: number | null
        'Plus 20%'?: number | null
        'Minus 20%'?: number | null
        'Only Deposits'?: number | null
    }> = []

    // Sample historical points to Half-Yearly so historical data isn't overcrowded with dense monthly points
    const sampledHistorical = historicalSeries && historicalSeries.length > 0
        ? applyPeriodAgg(historicalSeries, 'Half-Yearly')
        : []

    let lastDateStr = ''
    if (sampledHistorical.length > 0) {
        const histPoints = sampledHistorical.slice(0, sampledHistorical.length - 1)
        for (const p of histPoints) {
            points.push({
                label: p.date,
                isProjection: false,
                'Actual Net Worth': Math.round(p.balance),
                'Actual Deposits': Math.round(p.cumDeposit),
                Baseline: null,
                'Plus 20%': null,
                'Minus 20%': null,
                'Only Deposits': null,
            })
        }
        lastDateStr = sampledHistorical[sampledHistorical.length - 1].date
    }

    const todayLabel = lastDateStr ? `Today (${lastDateStr})` : 'Today'
    const lastPoint = sampledHistorical.length > 0 ? sampledHistorical[sampledHistorical.length - 1] : null
    const actualNetWorthToday = lastPoint ? Math.round(lastPoint.balance) : currentNetWorth
    const actualDepositsToday = lastPoint ? Math.round(lastPoint.cumDeposit) : null

    points.push({
        label: todayLabel,
        isProjection: false,
        'Actual Net Worth': actualNetWorthToday,
        'Actual Deposits': actualDepositsToday,
        Baseline: currentNetWorth,
        'Plus 20%': currentNetWorth,
        'Minus 20%': currentNetWorth,
        'Only Deposits': currentNetWorth,
    })

    const baseYear = lastDateStr ? parseInt(lastDateStr.substring(0, 4), 10) || new Date().getFullYear() : new Date().getFullYear()

    for (let y = 1; y <= yearsToProject; y++) {
        const n = y * 12
        const savingsFV = futureValue(savingsBalance, savingsMonthly, savingsMonthlyReturn, n)
        const yearLabel = `+${y}y (${baseYear + y})`

        points.push({
            label: yearLabel,
            isProjection: true,
            'Actual Net Worth': null,
            'Actual Deposits': null,
            Baseline: Math.round(futureValue(investBalance, monthlyInvest, monthlyReturn, n) + savingsFV),
            'Plus 20%': Math.round(futureValue(investBalance, invest120, monthlyReturn, n) + savingsFV),
            'Minus 20%': Math.round(futureValue(investBalance, invest80, monthlyReturn, n) + savingsFV),
            'Only Deposits': Math.round(investBalance + savingsBalance + (monthlyInvest + savingsMonthly) * n),
        })
    }

    return { data: points, todayLabel }
}

