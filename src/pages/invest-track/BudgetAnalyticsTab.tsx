import { toggleSet } from '../../utils/toggleSet'
import type {BudgetEntry, MoneyFlow} from "../../api/investments.ts";
import {useMemo, useState} from "react";
import styles from "./BudgetEntriesPage.module.css";
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Legend,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis
} from "recharts";
import {getCategoryIcon} from './components/categoryIcon'
import {buildAvgPie, fmt, summarizeBudget} from './budgetAnalytics'
import {budgetDate} from './hooks/budgetPeriods'
import {ChartTooltip} from './components/ChartTooltip'
import {Button} from '../../components/ui/Button'
import {Checkbox} from '../../components/fields/Checkbox'
import {TextField} from '../../components/fields/TextField'
import { MonthlyMoneyFlowCharts } from "./components/MonthlyMoneyFlowCharts";

const PIE_PALETTE = [
    '#ef4444', '#f59e0b', '#6366f1', '#22d3ee', '#10b981',
    '#8b5cf6', '#ec4899', '#3b82f6', '#a8a29e', '#fbbf24',
]


// ── Analytics Tab ─────────────────────────────────────────────────────────────

function RankingList({title, items, isIncome}: {
    title: string;
    items: { name: string; total: number }[];
    isIncome: boolean
}) {
    const max = items[0]?.total ?? 1
    const color = isIncome ? '#10b981' : '#ef4444'
    const barColor = isIncome ? 'rgba(16,185,129,0.5)' : 'rgba(239,68,68,0.5)'
    return (
        <div className={styles.rankCol}>
            <h4 className={styles.rankTitle} style={{color}}>{title}</h4>
            {items.length === 0 && <span className={styles.noData}>No data</span>}
            {items.map((item, i) => (
                <div key={item.name} className={styles.rankRow}>
                    <span className={styles.rankNum}>{i + 1}.</span>
                    <span className={styles.rankName}>{item.name}</span>
                    <div className={styles.rankTrack}>
                        <div className={styles.rankBar}
                             style={{width: `${Math.round((item.total / max) * 100)}%`, background: barColor}}/>
                    </div>
                    <span className={styles.rankAmount} style={{color}}>{fmt(item.total)}</span>
                </div>
            ))}
        </div>
    )
}

export function BudgetAnalyticsTab({entries, monthlyMoneyFlows}: {
    entries: BudgetEntry[];
    monthlyMoneyFlows?: { current?: MoneyFlow; previous?: MoneyFlow };
}) {
    const now = new Date()
    const defaultFrom = budgetDate(new Date(now.getFullYear(), now.getMonth() - 11, 1))
    const defaultTo = budgetDate(now)

    const [fromDate, setFromDate] = useState(defaultFrom)
    const [toDate, setToDate] = useState(defaultTo)
    const [pieYear, setPieYear] = useState(now.getFullYear())

    const allCats = useMemo(() => {
        const cats = new Set<string>()
        entries.forEach(e => {
            if (e.entryDate && (!fromDate || e.entryDate >= fromDate) && (!toDate || e.entryDate <= toDate))
                cats.add(e.category || 'Uncategorized')
        })
        return [...cats].sort()
    }, [entries, fromDate, toDate])

    const [excluded, setExcluded] = useState(new Set<string>())
    const selectedCats = useMemo(() => new Set(allCats.filter(cat => !excluded.has(cat))), [allCats, excluded])
    const {monthlyData, topExpByCategory, topIncByCategory, topExpByTag, topIncByTag} = useMemo(
        () => summarizeBudget(entries, fromDate, toDate, selectedCats), [entries, fromDate, toDate, selectedCats],
    )
    const pieData = useMemo(() => buildAvgPie(entries, pieYear), [entries, pieYear])

    return (
        <div className={styles.analyticsWrap}>

            {/* Controls */}
            <div className={styles.analyticsControls}>
                <TextField type="date" label="From" value={fromDate} onChange={event => setFromDate(event.target.value)} />
                <TextField type="date" label="To" value={toDate} onChange={event => setToDate(event.target.value)} />
            </div>

            <MonthlyMoneyFlowCharts current={monthlyMoneyFlows?.current} previous={monthlyMoneyFlows?.previous}/>

            {/* Category filter */}
            <div className={styles.catFilterWrap}>
                <div className={styles.catFilterBtns}>
                    <Button size="sm" onClick={() => setExcluded(new Set())}>Select All</Button>
                    <Button size="sm" onClick={() => setExcluded(new Set(allCats))}>Deselect All</Button>
                </div>
                <div className={styles.catCheckboxes}>
                    {allCats.map(cat => (
                        <Checkbox key={cat} label={<>{getCategoryIcon(cat)} {cat}</>} checked={selectedCats.has(cat)}
                            onChange={() => setExcluded(prev => toggleSet(prev, cat))} />
                    ))}
                </div>
            </div>

            {/* Monthly income vs expense chart */}
            <div className={styles.analyticsCard}>
                <h3 className={styles.analyticsTitle}>Monthly Income vs Expense</h3>
                {monthlyData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={320} minWidth={0}>
                        <BarChart data={monthlyData} margin={{top: 10, right: 15, bottom: 4, left: 8}}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                            <XAxis dataKey="month" tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                            <YAxis tickFormatter={v => `${(v / 1000).toFixed(0)}k`} tick={{fontSize: 11, fill: '#888'}}
                                   tickLine={false}/>
                            <Tooltip content={<ChartTooltip format={fmt}/>}/>
                            <Legend wrapperStyle={{fontSize: 12}}/>
                            <Bar dataKey="income" name="Income" fill="#10b981" radius={[3, 3, 0, 0]} isAnimationActive={false}/>
                            <Bar dataKey="expense" name="Expense" fill="#ef4444" radius={[3, 3, 0, 0]} isAnimationActive={false}/>
                        </BarChart>
                    </ResponsiveContainer>
                ) : <div className={styles.noData}>No data for selected range/categories</div>}
            </div>

            {/* Category Ranking */}
            <div className={styles.analyticsCard}>
                <h3 className={styles.analyticsTitle}>Category Ranking</h3>
                <div className={styles.rankRow2Col}>
                    <RankingList title="Top Expenses" items={topExpByCategory} isIncome={false}/>
                    <RankingList title="Top Income" items={topIncByCategory} isIncome={true}/>
                </div>
            </div>

            {/* Tag Ranking */}
            <div className={styles.analyticsCard}>
                <h3 className={styles.analyticsTitle}>Tag Ranking</h3>
                <div className={styles.rankRow2Col}>
                    <RankingList title="Top Expenses" items={topExpByTag} isIncome={false}/>
                    <RankingList title="Top Income" items={topIncByTag} isIncome={true}/>
                </div>
            </div>

            {/* Avg monthly expenses pie */}
            <div className={styles.analyticsCard}>
                <div className={styles.pieTitleRow}>
                    <h3 className={styles.analyticsTitle}>Average Monthly Expenses by Category</h3>
                    <div className={styles.yearBtns}>
                        {[now.getFullYear(), now.getFullYear() - 1].map(y => (
                            <Button key={y} size="sm" variant={pieYear === y ? 'primary' : 'secondary'}
                                aria-pressed={pieYear === y} onClick={() => setPieYear(y)}>{y}</Button>
                        ))}
                    </div>
                </div>

                {pieData.length > 0 ? (
                    <div className={styles.pieRow}>
                        <ResponsiveContainer width="100%" maxHeight={340} aspect={1} minWidth={0} style={{maxWidth: 340}}>
                            <PieChart>
                                <Pie data={pieData} dataKey="value" nameKey="name"
                                     cx="50%" cy="50%" innerRadius="35%" outerRadius="80%" paddingAngle={2}
                                     isAnimationActive={false}>
                                    {pieData.map((_, i) => <Cell key={i} fill={PIE_PALETTE[i % PIE_PALETTE.length]}/>)}
                                </Pie>
                                <Tooltip formatter={v => fmt(Number(v))}/>
                            </PieChart>
                        </ResponsiveContainer>
                        <div className={styles.pieLegend}>
                            {(() => {
                                const total = pieData.reduce((s, d) => s + d.value, 0)
                                return pieData.map((d, i) => (
                                    <div key={d.name} className={styles.legendRow}>
                                        <span className={styles.legendDot}
                                              style={{background: PIE_PALETTE[i % PIE_PALETTE.length]}}/>
                                        <span className={styles.legendName}>{d.name}</span>
                                        <span className={styles.legendAmt} style={{color: '#ef4444'}}>
                      {fmt(d.value)} ({total > 0 ? Math.round((d.value / total) * 100) : 0}%)
                    </span>
                                    </div>
                                ))
                            })()}
                        </div>
                    </div>
                ) : <div className={styles.noData}>No expense data for {pieYear}</div>}
            </div>
        </div>
    )
}
