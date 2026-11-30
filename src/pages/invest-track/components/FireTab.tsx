import {useMemo, useState} from 'react'
import {CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts'
import type {DashboardKpi, TimeSeriesPoint} from '../../../api/investments'
import {PLN} from './dashboardFormatters'
import {computeFireChartData, computeMonthlyReturn, estimateMonthsToTarget, FIRE_STAGE_NAMES, FIRE_STAGE_PCTS, formatMonths, futureValue} from './fireCalculations'
import styles from '../DashboardPage.module.css'

export function FireTab({kpi, fireGoal, onGoalChange, historicalSeries}: {
    kpi: DashboardKpi; fireGoal: number; onGoalChange: (g: number) => void; historicalSeries?: TimeSeriesPoint[]
}) {
    const savingsNetDeps = kpi.savingsNetDeposits ?? (kpi.savingsBalance - kpi.savingsGrowth)
    const investSpan = Math.max(1, kpi.investMonthsSpan)
    const savingsSpan = Math.max(1, kpi.savingsMonthsSpan ?? kpi.investMonthsSpan)
    const avgMonthlyInvest = kpi.investNetDeposits / investSpan
    const avgMonthlySavings = savingsNetDeps / savingsSpan
    const monthlyReturn = computeMonthlyReturn(kpi.investBalance, kpi.investNetDeposits, investSpan, kpi.investTwr)
    const savingsMonthlyReturn = computeMonthlyReturn(kpi.savingsBalance, savingsNetDeps, savingsSpan, kpi.savingsTwr)

    const defaultTotal = Math.ceil(avgMonthlyInvest + avgMonthlySavings)

    const [autoMode, setAutoMode] = useState(true)
    const [yearsToInvest, setYearsToInvest] = useState(5)
    const [totalMonthly, setTotalMonthly] = useState(defaultTotal)
    const [manualInvest, setManualInvest] = useState(Math.ceil(avgMonthlyInvest))
    const [manualSavings, setManualSavings] = useState(Math.ceil(avgMonthlySavings))

    const investMonthly = autoMode ? avgMonthlyInvest : manualInvest
    const savingsMonthly = autoMode ? Math.max(0, totalMonthly - avgMonthlyInvest) : manualSavings

    const { data: chartData, todayLabel } = useMemo(
        () => computeFireChartData(kpi.investBalance, kpi.savingsBalance, investMonthly, savingsMonthly, monthlyReturn, savingsMonthlyReturn, yearsToInvest, historicalSeries),
        [kpi.investBalance, kpi.savingsBalance, investMonthly, savingsMonthly, monthlyReturn, savingsMonthlyReturn, yearsToInvest, historicalSeries],
    )

    const stages = useMemo(() =>
            FIRE_STAGE_PCTS.map((pct, i) => {
                const amount = (fireGoal * pct) / 100
                const progress = amount > 0 ? Math.min(1, kpi.netWorth / amount) : 1
                const left = Math.max(0, amount - kpi.netWorth)
                const monthsEst = estimateMonthsToTarget(
                    kpi.investBalance, kpi.savingsBalance, avgMonthlyInvest, avgMonthlySavings, monthlyReturn, savingsMonthlyReturn, amount,
                )
                return {name: FIRE_STAGE_NAMES[i], pct, amount, progress, left, monthsEst, achieved: left === 0}
            }),
        [fireGoal, kpi, avgMonthlyInvest, avgMonthlySavings, monthlyReturn, savingsMonthlyReturn])

    const investAnnualReturn = (Math.pow(1 + monthlyReturn, 12) - 1) * 100
    const savingsAnnualReturn = (Math.pow(1 + savingsMonthlyReturn, 12) - 1) * 100

    const nextYearInvestFV = futureValue(kpi.investBalance, avgMonthlyInvest, monthlyReturn, 12)
    const nextYearSavingsFV = futureValue(kpi.savingsBalance, avgMonthlySavings, savingsMonthlyReturn, 12)
    const nextYearCombined = nextYearInvestFV + nextYearSavingsFV
    const nextYearPlus20 = futureValue(kpi.investBalance, avgMonthlyInvest * 1.2, monthlyReturn, 12)
        + futureValue(kpi.savingsBalance, avgMonthlySavings * 1.2, savingsMonthlyReturn, 12)

    return (
        <div className={styles.fireContainer}>

            {/* 1 — Goal editor */}
            <div className={styles.fireGoalRow}>
                <span className={styles.kpiLabel}>FIRE Goal (PLN):</span>
                <input
                    type="number" className={styles.fireGoalInput}
                    value={fireGoal} onChange={e => onGoalChange(Number(e.target.value))} step={50000}
                />
                <span className={styles.kpiValue}>{PLN(fireGoal)}</span>
                <span className={styles.kpiSub}>Change goal and projections update automatically.</span>
            </div>

            {/* 2 — FIRE Stages (first, main content) */}
            <div className={styles.fireCard}>
                <h3 className={styles.fireCardTitle}>FIRE Stages</h3>
                <div className={styles.stagesHeader}>
                    <span>Stage</span><span>% goal</span><span>Amount</span>
                    <span>How much left</span><span>How many months?</span><span>Progress</span>
                </div>
                {stages.map(s => (
                    <div key={s.pct} className={`${styles.stageRow} ${s.achieved ? styles.stageAchieved : ''}`}>
                        <div className={styles.stageName}>{s.name}</div>
                        <div className={styles.stagePct}>{s.pct}%</div>
                        <div className={styles.stageAmount}>{PLN(s.amount)}</div>
                        <div className={`${styles.stageLeft} ${s.achieved ? styles.positive : ''}`}>
                            {s.achieved ? 'Achieved' : PLN(s.left)}
                        </div>
                        <div className={styles.stageMonths}>
                            {s.achieved ? '—' : formatMonths(s.monthsEst)}
                        </div>
                        <div className={styles.stageProgressCol}>
                            <div className={styles.progressBar}>
                                <div className={styles.progressFill}
                                     style={{
                                         width: `${s.progress * 100}%`,
                                         background: s.achieved ? '#22c55e' : '#6366f1'
                                     }}/>
                            </div>
                            <span className={styles.progressPct}>{(s.progress * 100).toFixed(1)}%</span>
                        </div>
                    </div>
                ))}
                <div className={styles.stagesNote}>
                    * Projections use historical deposits and estimated monthly returns for investments and savings.
                </div>
            </div>

            {/* 3 — Goal progress and variance (chart + controls + metrics) */}
            <div className={styles.fireCard}>
                <h3 className={styles.fireCardTitle}>Goal progress and variance</h3>

                {/* 3a — Mode toggle */}
                <div className={styles.fireModeToggle}>
                    <span className={styles.kpiLabel}>Mode:</span>
                    <button className={`${styles.filterBtn} ${autoMode ? styles.filterActive : ''}`}
                            onClick={() => setAutoMode(true)}>Auto
                    </button>
                    <button className={`${styles.filterBtn} ${!autoMode ? styles.filterActive : ''}`}
                            onClick={() => setAutoMode(false)}>Manual
                    </button>
                </div>

                {/* 3b — Chart */}
                <ResponsiveContainer width="100%" height={480} minWidth={0}>
                    <LineChart data={chartData} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                        <XAxis dataKey="label" tick={{fontSize: 10, fill: '#888'}} tickLine={false}/>
                        <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{fontSize: 11, fill: '#888'}}
                               tickLine={false}/>
                        <Tooltip formatter={(v: any) => v != null ? PLN(Number(v)) : ''} labelFormatter={(l) => `${l}`}/>
                        <Legend wrapperStyle={{fontSize: 12}}/>
                        <ReferenceLine y={fireGoal} stroke="#f59e0b" strokeDasharray="6 3"
                                       label={{value: 'FIRE Goal', fill: '#f59e0b', fontSize: 11}}/>
                        <ReferenceLine x={todayLabel} stroke="#64748b" strokeDasharray="4 4"
                                       label={{value: 'Today', fill: '#94a3b8', fontSize: 11, position: 'top'}}/>
                        <Line type="monotone" dataKey="Actual Net Worth" stroke="#3b82f6" strokeWidth={2.5} dot={false} isAnimationActive={false} connectNulls/>
                        <Line type="monotone" dataKey="Actual Deposits" stroke="#64748b" strokeWidth={1.5} dot={false}
                              strokeDasharray="4 4" isAnimationActive={false} connectNulls/>
                        <Line type="monotone" dataKey="Baseline" stroke="#6366f1" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls/>
                        <Line type="monotone" dataKey="Plus 20%" stroke="#22c55e" strokeWidth={1.5} dot={false}
                              strokeDasharray="4 2" isAnimationActive={false} connectNulls/>
                        <Line type="monotone" dataKey="Minus 20%" stroke="#ef4444" strokeWidth={1.5} dot={false}
                              strokeDasharray="4 2" isAnimationActive={false} connectNulls/>
                        <Line type="monotone" dataKey="Only Deposits" stroke="#94a3b8" strokeWidth={1} dot={false}
                              strokeDasharray="2 3" isAnimationActive={false} connectNulls/>
                    </LineChart>
                </ResponsiveContainer>

                {/* 3c — Controls: years | deposit inputs */}
                <div className={styles.fireControlsRow}>
                    <div className={styles.fireInputGroup}>
                        <span className={styles.kpiLabel}>How many years do you want to invest?</span>
                        <input type="number" className={styles.fireGoalInput}
                               value={yearsToInvest} min={1} max={30} step={1}
                               onChange={e => setYearsToInvest(Math.min(30, Math.max(1, Number(e.target.value))))}/>
                    </div>

                    {autoMode && (
                        <div className={styles.fireInputGroup}>
                            <span
                                className={styles.kpiLabel}>Total monthly savings (investments + savings) (PLN):</span>
                            <input type="number" className={styles.fireGoalInput}
                                   value={totalMonthly} min={0} step={1000}
                                   onChange={e => setTotalMonthly(Number(e.target.value))}/>
                        </div>
                    )}

                    {!autoMode && (
                        <>
                            <div className={styles.fireInputGroup}>
                                <span className={styles.kpiLabel}>Total monthly savings (PLN):</span>
                                <input type="number" className={styles.fireGoalInput}
                                       value={totalMonthly} min={0} step={1000}
                                       onChange={e => setTotalMonthly(Number(e.target.value))}/>
                            </div>
                            <div className={styles.fireInputGroup}>
                                <span className={styles.kpiLabel}>Monthly to investments (Investment + Crypto + Bonds) (PLN):</span>
                                <input type="number" className={styles.fireGoalInput}
                                       value={manualInvest} min={0} step={100}
                                       onChange={e => setManualInvest(Number(e.target.value))}/>
                            </div>
                            <div className={styles.fireInputGroup}>
                                <span className={styles.kpiLabel}>Monthly to savings accounts (PLN):</span>
                                <input type="number" className={styles.fireGoalInput}
                                       value={manualSavings} min={0} step={100}
                                       onChange={e => setManualSavings(Number(e.target.value))}/>
                            </div>
                        </>
                    )}
                </div>

                {/* 3d — Metric tiles */}
                <div className={styles.fireMetricRow}>
                    <div className={styles.metricBox}>
                        <span className={styles.metricValue}>{PLN(kpi.investBalance)}</span>
                        <span className={styles.metricLabel}>Investment Balance</span>
                    </div>
                    <div className={styles.metricBox}>
                        <span className={styles.metricValue}>{PLN(kpi.savingsBalance)}</span>
                        <span className={styles.metricLabel}>Savings Balance</span>
                    </div>
                    <div className={styles.metricBox}>
                        <span className={styles.metricValue}>{PLN(kpi.netWorth)}</span>
                        <span className={styles.metricLabel}>Net Worth</span>
                    </div>
                    <div className={styles.metricBox}>
                        <span className={styles.metricValue}>{PLN(nextYearCombined)}</span>
                        <span className={styles.metricLabel}>Prognosed next year net worth</span>
                    </div>
                    <div className={styles.metricBox}>
                        <span className={styles.metricValue}>{PLN(nextYearPlus20)}</span>
                        <span className={styles.metricLabel}>Prognosed next year (+20% deposit)</span>
                    </div>
                    <div className={styles.metricBox}>
                        <span className={styles.metricValue}>{PLN(avgMonthlyInvest)}</span>
                        <span className={styles.metricLabel}>Avg monthly investment deposit</span>
                    </div>
                    <div className={styles.metricBox}>
                        <span className={styles.metricValue}>{PLN(avgMonthlySavings)}</span>
                        <span className={styles.metricLabel}>Avg monthly savings deposit</span>
                    </div>
                    <div className={styles.metricBox}>
                        <span className={styles.metricValue}>{investAnnualReturn.toFixed(2)}%</span>
                        <span className={styles.metricLabel}>Annual investment return (nominal)</span>
                    </div>
                    <div className={styles.metricBox}>
                        <span className={styles.metricValue}>{(monthlyReturn * 100).toFixed(3)}%</span>
                        <span className={styles.metricLabel}>Monthly investment return (nominal)</span>
                    </div>
                    <div className={styles.metricBox}>
                        <span className={styles.metricValue}>{savingsAnnualReturn.toFixed(2)}%</span>
                        <span className={styles.metricLabel}>Savings annual return (nominal)</span>
                    </div>
                    <div className={styles.metricBox}>
                        <span className={styles.metricValue}>{(savingsMonthlyReturn * 100).toFixed(3)}%</span>
                        <span className={styles.metricLabel}>Monthly savings return (nominal)</span>
                    </div>
                </div>

                {/* 3e — Bottom info */}
                <div className={styles.fireBottomInfo}>
                    Target: {PLN(fireGoal)}.
                </div>
            </div>

        </div>
    )
}

