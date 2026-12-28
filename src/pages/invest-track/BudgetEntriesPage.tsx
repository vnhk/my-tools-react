import {localDate} from '../../utils/localDate'
import {useCallback, useEffect, useState} from 'react'

import {budgetEntriesApi, type MoneyFlow} from '../../api/investments'
import {type BudgetPeriod} from './hooks/budgetPeriods'
import {useBudgetPeriods} from './hooks/useBudgetPeriods'
import {BudgetLoadStatus} from './BudgetLoadStatus'
import styles from './BudgetEntriesPage.module.css'
import {Button} from '../../components/ui/Button'
import {BudgetTreeTab} from "./BudgetTreeTab.tsx";
import {EntityFilters} from "../../components/ui/EntityFilters.tsx";
import {useEntityFilters} from "../../hooks/useEntityFilters.ts";
import {BudgetAnalyticsTab} from "./BudgetAnalyticsTab.tsx";

// ── Main page ─────────────────────────────────────────────────────────────────

type BudgetTab = 'Budget Tree' | 'Charts'
const TABS: BudgetTab[] = ['Budget Tree', 'Charts']

export function BudgetEntriesPage() {
    const [monthlyMoneyFlows, setMonthlyMoneyFlows] = useState<{ current?: MoneyFlow; previous?: MoneyFlow }>({})
    const [categories, setCategories] = useState<string[] | null>(null)
    const [activeTab, setActiveTab] = useState<BudgetTab>('Budget Tree')
    const [defaults] = useState(() => {
        const now = new Date()
        return {
            entryDate_from: localDate(new Date(now.getFullYear(), now.getMonth() - 11, 1)),
            entryDate_to: localDate(now),
        }
    })
    const {filters, setFilter, clearFilters} = useEntityFilters(defaults, {})
    const fetchEntries = useCallback(async ({from, to}: BudgetPeriod, signal: AbortSignal) => {
        const {data} = await budgetEntriesApi.getAll({
            page: 0, size: 100000, ...filters, entryDate_from: from, entryDate_to: to,
        }, signal)
        return data.content ?? []
    }, [filters])
    const {rows: entries, phase, reload, pendingMonths} = useBudgetPeriods({
        from: typeof filters.entryDate_from === 'string' ? filters.entryDate_from : undefined,
        to: typeof filters.entryDate_to === 'string' ? filters.entryDate_to : undefined,
    }, fetchEntries)

    useEffect(() => {
        if (activeTab !== 'Charts') return
        setMonthlyMoneyFlows({})
        const now = new Date()
        const currentStart = new Date(now.getFullYear(), now.getMonth(), 1)
        const currentEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0)
        const previousStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
        const previousEnd = new Date(now.getFullYear(), now.getMonth(), 0)
        let active = true

        Promise.all([
            budgetEntriesApi.getMoneyFlow({ ...filters, entryDate_from: localDate(currentStart), entryDate_to: localDate(currentEnd) }),
            budgetEntriesApi.getMoneyFlow({ ...filters, entryDate_from: localDate(previousStart), entryDate_to: localDate(previousEnd) }),
        ]).then(([current, previous]) => {
            if (active) setMonthlyMoneyFlows({ current: current.data, previous: previous.data })
        }).catch(() => {
            if (active) setMonthlyMoneyFlows({})
        })

        return () => { active = false }
    }, [activeTab, filters])

    // Category suggestions are independent of date and text filters.
    const needsCategories = categories === null && phase !== 'first'
    useEffect(() => {
        if (!needsCategories) return
        let active = true
        budgetEntriesApi.getCategories().then(({data}) => {
            if (active) setCategories(data)
        }).catch(() => { /* Keep existing suggestions available. */ })
        return () => { active = false }
    }, [needsCategories])

    const loadStatus = <BudgetLoadStatus phase={phase} pendingMonths={pendingMonths} reload={reload}
                                         compact={activeTab === 'Budget Tree'}/>
    return (
        <div className={styles.page}>
            {/* Inner tabs */}
            <div className={styles.innerTabRow}>
                {TABS.map(t => (
                    <Button key={t} size="sm" variant={t === activeTab ? 'primary' : 'ghost'}
                            aria-pressed={t === activeTab} onClick={() => setActiveTab(t)}>{t}</Button>
                ))}
            </div>

            <div className={styles.filtersRow}>
                <div className={styles.toolbar}>
                    <EntityFilters entityName="BudgetEntry" filters={filters}
                                   dynamicOptions={{category: categories ?? []}}
                                   onFiltersChange={setFilter}
                                   onClear={clearFilters}/>
                </div>
            </div>

            {activeTab === 'Budget Tree' && (
                <BudgetTreeTab entries={entries} categories={categories ?? []}
                               loadStatus={loadStatus} complete={phase === 'complete'}
                               onReload={() => {
                                   setCategories(null)
                                   reload()
                               }}/>
            )}
            {activeTab === 'Charts' && (phase === 'complete'
                ? <BudgetAnalyticsTab entries={entries} monthlyMoneyFlows={monthlyMoneyFlows}/>
                : loadStatus)}
        </div>
    )
}
