import {useEffect, useMemo, useReducer, useState} from 'react'
import {budgetPeriods, pendingMonthCount, type BudgetPeriod} from './budgetPeriods'

type LoadPeriod<T> = (period: BudgetPeriod, signal: AbortSignal) => Promise<T[]>
export type BudgetLoadPhase = 'first' | 'remaining' | 'complete' | 'failed'

export function useBudgetPeriods<T>({from, to}: BudgetPeriod, fetchPeriod: LoadPeriod<T>) {
    const [revision, reload] = useReducer((value: number) => value + 1, 0)
    const request = useMemo(() => ({
        periods: budgetPeriods({from, to}),
        fetchPeriod,
        revision,
    }), [from, to, fetchPeriod, revision])
    const [result, setResult] = useState<{request: typeof request, rows: T[], phase: BudgetLoadPhase}>()
    const phase = result?.request === request ? result.phase : 'first'

    // Starting the second request in an effect lets React commit the first month first.
    useEffect(() => {
        if (phase !== 'first' && phase !== 'remaining') return
        const controller = new AbortController()
        const {signal} = controller
        const periods = phase === 'first' ? request.periods.slice(0, 1) : request.periods.slice(1)
        const load = async () => {
            if (signal.aborted) return
            try {
                const batches = await Promise.all(periods.map(period => request.fetchPeriod(period, signal)))
                if (signal.aborted) return
                const rows = batches.flat()
                setResult(previous => ({
                    request,
                    rows: phase === 'remaining' && previous ? previous.rows.concat(rows) : rows,
                    phase: phase === 'first' && request.periods.length > 1 ? 'remaining' : 'complete',
                }))
            } catch {
                if (!signal.aborted) setResult(previous => ({
                    request, rows: phase === 'remaining' && previous ? previous.rows : [], phase: 'failed',
                }))
            }
        }
        queueMicrotask(load)
        return () => controller.abort()
    }, [request, phase])

    const pendingMonths = phase === 'first' || phase === 'remaining'
        ? pendingMonthCount({from, to}, phase === 'remaining') : 0
    return {rows: result?.request === request ? result.rows : [], phase, reload, pendingMonths}
}
