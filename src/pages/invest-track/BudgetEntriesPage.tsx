import {useCallback, useEffect, useState} from 'react'

import {budgetEntriesApi, type MoneyFlow} from '../../api/investments'
import {budgetDate, type BudgetPeriod} from './hooks/budgetPeriods'
import {useBudgetPeriods} from './hooks/useBudgetPeriods'
import {BudgetLoadStatus} from './BudgetLoadStatus'
import styles from './BudgetEntriesPage.module.css'
import {BudgetTreeTab} from "./BudgetTreeTab.tsx";
import {EntityFilters} from "../../components/ui/EntityFilters.tsx";
import {useEntityFilters} from "../../hooks/useEntityFilters.ts";
import {BudgetAnalyticsTab} from "./BudgetAnalyticsTab.tsx";


import type React from 'react'
import {
    LuShoppingCart,
    LuUtensils,
    LuHouse,
    LuCar,
    LuBriefcase,
    LuSparkles,
    LuClapperboard,
    LuDisc,
    LuLandmark,
    LuStethoscope,
    LuPlane,
    LuGraduationCap,
    LuTag,
} from 'react-icons/lu'

export function getCategoryIcon(name: string): React.ReactNode {
    const l = name.toLowerCase()
    if (l.includes('shop') || l.includes('shopping')) return <LuShoppingCart className={styles.catIcon} />
    if (l.includes('food') || l.includes('restaurant')) return <LuUtensils className={styles.catIcon} />
    if (l.includes('house') || l.includes('rent') || l.includes('home')) return <LuHouse className={styles.catIcon} />
    if (l.includes('car') || l.includes('fuel') || l.includes('transport')) return <LuCar className={styles.catIcon} />
    if (l.includes('work') || l.includes('salary')) return <LuBriefcase className={styles.catIcon} />
    if (l.includes('wedding')) return <LuSparkles className={styles.catIcon} />
    if (l.includes('entertainment') || l.includes('movie') || l.includes('cinema')) return <LuClapperboard className={styles.catIcon} />
    if (l.includes('subscription') || l.includes('media')) return <LuDisc className={styles.catIcon} />
    if (l.includes('loan') || l.includes('bank')) return <LuLandmark className={styles.catIcon} />
    if (l.includes('health') || l.includes('medicine') || l.includes('pharmacy')) return <LuStethoscope className={styles.catIcon} />
    if (l.includes('travel') || l.includes('vacation') || l.includes('trip') || l.includes('hotel')) return <LuPlane className={styles.catIcon} />
    if (l.includes('education') || l.includes('course') || l.includes('school')) return <LuGraduationCap className={styles.catIcon} />
    return <LuTag className={styles.catIcon} />
}

// TO BE CHANGED, USE BACKED TODO
export function toPln(value: number, currency: string): number {
    if (currency === 'EUR') return value * 4.34
    if (currency === 'USD') return value * 3.7
    return value
}

export function fmt(amount: number, currency = 'PLN'): string {
    return new Intl.NumberFormat('pl-PL', {
        style: 'currency', currency, maximumFractionDigits: 2,
    }).format(Math.abs(amount))
}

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
            entryDate_from: budgetDate(new Date(now.getFullYear(), now.getMonth() - 11, 1)),
            entryDate_to: budgetDate(now),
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
            budgetEntriesApi.getMoneyFlow({ ...filters, entryDate_from: budgetDate(currentStart), entryDate_to: budgetDate(currentEnd) }),
            budgetEntriesApi.getMoneyFlow({ ...filters, entryDate_from: budgetDate(previousStart), entryDate_to: budgetDate(previousEnd) }),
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
                    <button key={t}
                            className={`${styles.innerTabBtn} ${t === activeTab ? styles.innerTabActive : ''}`}
                            onClick={() => setActiveTab(t)}>{t}</button>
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
