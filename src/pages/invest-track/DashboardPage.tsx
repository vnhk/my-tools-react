import {Button} from '../../components/ui/Button'
import {Checkbox} from '../../components/fields/Checkbox'
import {TextField} from '../../components/fields/TextField'
import {toggleSet} from '../../utils/toggleSet'
import {budgetDate} from './hooks/budgetPeriods'
import {ChartTooltip} from './components/ChartTooltip'
import {Fragment, useEffect, useMemo, useState} from 'react'
import {
    Area,
    ComposedChart,
    Bar,
    BarChart,
    CartesianGrid,
    Legend,
    Line,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts'
import {
    type DashboardData,
    investDashboardApi,
    type TimeSeriesPoint,
    type WalletTimeSeriesEntry,
} from '../../api/investments'
import {CustomSelect} from '../../components/fields/CustomSelect'
import styles from './DashboardPage.module.css'
import {PLN, PCT} from './components/dashboardFormatters'
import {
    aggregateAllWallets, applyPeriodAgg, benchmarks, earningsPoint, walletTotals, type Comparison, type PeriodAgg,
} from './components/seriesUtils'
import {FireTab} from './components/FireTab'
import {StrategiesTab} from './components/StrategiesTab'
import {AllocationPie} from './components/AllocationPie'

// ── helpers ───────────────────────────────────────────────────────────────────

const QUICK_FILTERS = ['MTD', 'YTD', '1Y', '3Y', '5Y', 'ALL'] as const
type Filter = typeof QUICK_FILTERS[number]

const INNER_TABS = ['Dashboard', 'Balance', 'Earnings', 'FIRE', 'Short Term Strategies'] as const
type InnerTab = typeof INNER_TABS[number]

const PERIOD_OPTS: PeriodAgg[] = ['Monthly', 'Two-Monthly', 'Quarterly', 'Half-Yearly', 'Yearly']
const AGG_OPTS = ['All Wallets', 'One Wallet'] as const
type AggMode = typeof AGG_OPTS[number]

function applyDateRange(series: TimeSeriesPoint[], from: string, to: string): TimeSeriesPoint[] {
    return series.filter(p => (!from || p.date >= from) && (!to || p.date <= to))
}

function filterSeries(series: TimeSeriesPoint[], filter: Filter): TimeSeriesPoint[] {
    if (!series.length) return series
    const now = new Date()
    const cutoff: Date = (() => {
        switch (filter) {
            case 'MTD':
                return new Date(now.getFullYear(), now.getMonth(), 1)
            case 'YTD':
                return new Date(now.getFullYear(), 0, 1)
            case '1Y':
                return new Date(now.getFullYear() - 1, now.getMonth(), now.getDate())
            case '3Y':
                return new Date(now.getFullYear() - 3, now.getMonth(), now.getDate())
            case '5Y':
                return new Date(now.getFullYear() - 5, now.getMonth(), now.getDate())
            default:
                return new Date(0)
        }
    })()
    const start = budgetDate(cutoff)
    return series.filter(p => p.date >= start)
}

// ── Shared sub-components ─────────────────────────────────────────────────────

function KpiCard({label, value, sub, trend, info}: {
    label: string; value: string; sub?: string; trend?: 'positive' | 'negative' | null; info?: string
}) {
    return (
        <div className={styles.kpiCard}>
            <span className={styles.kpiLabel}>
                {label}
                {info && (
                    <span className={styles.kpiInfoIcon} title={info} tabIndex={0} aria-label={info}>
                        i
                    </span>
                )}
            </span>
            <span className={[styles.kpiValue, trend ? styles[trend] : ''].join(' ')}>{value}</span>
            {sub && <span className={styles.kpiSub}>{sub}</span>}
        </div>
    )
}

function FilterRow({filter, onChange}: { filter: Filter; onChange: (f: Filter) => void }) {
    return (
        <div className={styles.filterRow}>
            {QUICK_FILTERS.map((f) => (
                <Button key={f} size="sm" variant={f === filter ? 'primary' : 'secondary'}
                    aria-pressed={f === filter} onClick={() => onChange(f)}>{f}</Button>
            ))}
        </div>
    )
}

function WalletFilterPanel({
                               aggMode, period, fromDate, toDate, onAggMode, onPeriod, onFromDate, onToDate,
                               allWallets, selectedWalletIds, onChangeSelectedWallets,
                           }: {
    aggMode: AggMode; period: PeriodAgg; fromDate: string; toDate: string
    onAggMode: (v: AggMode) => void; onPeriod: (v: PeriodAgg) => void
    onFromDate: (v: string) => void; onToDate: (v: string) => void
    allWallets: WalletTimeSeriesEntry[]
    selectedWalletIds: Set<string>
    onChangeSelectedWallets: (ids: Set<string>) => void
}) {
    return (
        <>
            <div className={styles.walletFilterRow}>
                <span className={styles.walletFilterLabel}>Aggregation:</span>
                <CustomSelect
                    className={styles.walletFilterSelect}
                    options={AGG_OPTS.map(o => ({value: o, label: o}))}
                    value={aggMode}
                    onChange={v => onAggMode(v as AggMode)}
                />
                <span className={styles.walletFilterLabel}>Period:</span>
                <CustomSelect
                    className={styles.walletFilterSelect}
                    options={PERIOD_OPTS.map(o => ({value: o, label: o}))}
                    value={period}
                    onChange={v => onPeriod(v as PeriodAgg)}
                />
                <TextField label="From" type="date" value={fromDate} onChange={e => onFromDate(e.target.value)}/>
                <TextField label="To" type="date" value={toDate} onChange={e => onToDate(e.target.value)}/>
            </div>
            <div className={styles.walletSelectionRow}>
                <span className={styles.walletFilterLabel}>Include Wallets:</span>
                {allWallets.map(({walletId, walletName}) => (
                    <Checkbox key={walletId} checked={selectedWalletIds.has(walletId)} label={walletName}
                        disabled={selectedWalletIds.size === 1 && selectedWalletIds.has(walletId)}
                        onChange={() => onChangeSelectedWallets(toggleSet(selectedWalletIds, walletId))}/>
                ))}
            </div>
        </>
    )
}

// ── Dashboard tab ─────────────────────────────────────────────────────────────

function ReturnsHeatmap({heatmap}: { heatmap: Record<string, number> }) {
    const entries = Object.entries(heatmap)
    if (!entries.length) return <div className={styles.empty}>No data</div>

    const years = [...new Set(entries.map(([k]) => k.split('-')[0]))].sort()
    const months = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']
    const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const map = Object.fromEntries(entries)

    const color = (v: number | undefined) => {
        if (v === undefined) return 'transparent'
        if (v > 3) return 'rgba(34,197,94,0.85)'
        if (v > 1) return 'rgba(34,197,94,0.5)'
        if (v > 0) return 'rgba(34,197,94,0.25)'
        if (v > -1) return 'rgba(239,68,68,0.25)'
        if (v > -3) return 'rgba(239,68,68,0.5)'
        return 'rgba(239,68,68,0.85)'
    }

    return (
        <div className={styles.heatmap}>
            <div className={styles.heatmapGrid}>
                <div className={styles.heatmapCorner}/>
                {MONTH_LABELS.map((m, i) => <div key={i} className={styles.heatmapMonthLabel}>{m}</div>)}
                {years.map((year) => (
                    <Fragment key={year}>
                        <div className={styles.heatmapYearLabel}>{year}</div>
                        {months.map((m) => {
                            const k = `${year}-${m}`
                            const val = map[k]
                            return (
                                <div key={k} className={styles.heatmapCell} style={{background: color(val)}}
                                     title={val !== undefined ? `${k}: ${PCT(val)}` : k}>
                                    {val !== undefined && <span className={styles.heatmapVal}>{val.toFixed(1)}</span>}
                                </div>
                            )
                        })}
                    </Fragment>
                ))}
            </div>
        </div>
    )
}

interface DashboardTabProps {
    data: DashboardData
    investSeries: TimeSeriesPoint[]
    netWorthSeries: TimeSeriesPoint[]
    ppkSeries: TimeSeriesPoint[]
    investFundSeries: TimeSeriesPoint[]
    comparisons: Set<Comparison>
}

const areaProps = {type: 'monotone', strokeWidth: 2, dot: false, isAnimationActive: false, connectNulls: true} as const

function comparisonLines(selected: Set<Comparison>) {
    return benchmarks.filter(({key}) => selected.has(key)).map(({key, label, color}) => (
        <Line {...areaProps} key={key} dataKey={key} name={label} stroke={color} strokeWidth={1.5} />
    ))
}

function DashboardTab({
    data, investSeries, netWorthSeries, ppkSeries, investFundSeries, comparisons,
}: DashboardTabProps) {
    const {kpi, allocation, heatmap, budget} = data
    const series = [
        { id: 'portfolio', title: 'Investment Portfolio: Balance vs Deposits', rows: investSeries, color: '#6366f1' },
        { id: 'net', title: 'Net Worth (All Wallets)', rows: netWorthSeries, color: '#22c55e' },
        { id: 'ppk', title: 'PPK: Balance vs Deposits', rows: ppkSeries, color: '#06b6d4' },
        { id: 'fund', title: 'Investment Funds: Balance vs Deposits', rows: investFundSeries, color: '#a855f7' },
    ]
    return (
        <>
            <section className={styles.kpiSection}>
                <h4 className={styles.sectionLabel}>Investments</h4>
                <div className={styles.kpiRow}>
                    <KpiCard label="Balance" value={PLN(kpi.investBalance)}/>
                    <KpiCard label="Net Deposits" value={PLN(kpi.investNetDeposits)}/>
                    <KpiCard label="Total Return" value={PLN(kpi.investReturn)}
                             sub={PCT(kpi.investReturnPct)} trend={kpi.investReturn >= 0 ? 'positive' : 'negative'}
                             info="Total return from investment wallets only (stocks, bonds, crypto, funds, PPK). Excludes savings accounts and cash."/>
                    <KpiCard label="Return Rate" value={PCT(kpi.investReturnPct)}
                             trend={kpi.investReturnPct >= 0 ? 'positive' : 'negative'}
                             info="Return rate from investment wallets only."/>
                    <KpiCard label="CAGR" value={PCT(kpi.investCagr)} sub="Compound Annual"
                             trend={kpi.investCagr >= 0 ? 'positive' : 'negative'}/>
                    <KpiCard label="TWR" value={PCT(kpi.investTwr)} sub="Time-Weighted"
                             trend={kpi.investTwr >= 0 ? 'positive' : 'negative'}/>
                </div>
                <h4 className={styles.sectionLabel}>Savings & Net Worth</h4>
                <div className={styles.kpiRow}>
                    <KpiCard label="Savings Balance" value={PLN(kpi.savingsBalance)}/>
                    <KpiCard label="Savings Growth" value={PLN(kpi.savingsGrowth)}
                             trend={kpi.savingsGrowth >= 0 ? 'positive' : 'negative'}
                             info="Interest and growth accumulated on savings accounts and fixed deposits."/>
                    <KpiCard label="Savings Return Rate" value={PCT(kpi.savingsReturnPct ?? 0)}
                             trend={(kpi.savingsReturnPct ?? 0) >= 0 ? 'positive' : 'negative'}
                             info="Return rate from savings accounts and cash."/>
                    <KpiCard label="Savings CAGR" value={PCT(kpi.savingsCagr ?? 0)} sub="Compound Annual"
                             trend={(kpi.savingsCagr ?? 0) >= 0 ? 'positive' : 'negative'}
                             info="Compound Annual Growth Rate of savings accounts."/>
                    <KpiCard label="Savings TWR" value={PCT(kpi.savingsTwr ?? 0)} sub="Time-Weighted"
                             trend={(kpi.savingsTwr ?? 0) >= 0 ? 'positive' : 'negative'}
                             info="Time-Weighted Return for savings accounts."/>
                    <KpiCard label="Net Worth" value={PLN(kpi.netWorth)}/>
                </div>
            </section>

            <div className={styles.chartGrid}>
                {series.map(({ title, rows, color, id }) => (
                    <div className={styles.chartCard} key={id}>
                        <h3 className={styles.chartTitle}>{title}</h3>
                        {rows.length > 1 ? (
                            <ResponsiveContainer width="100%" height={260} minWidth={0}>
                                <ComposedChart data={rows} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                                    <defs>
                                        {[color, '#f59e0b'].map((stroke, index) => (
                                            <linearGradient key={index} id={id + index} x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor={stroke} stopOpacity={0.3}/>
                                                <stop offset="95%" stopColor={stroke} stopOpacity={0}/>
                                            </linearGradient>
                                        ))}
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                                    <XAxis dataKey="date" tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                    <YAxis tickFormatter={v => (v / 1000).toFixed(0) + 'k'}
                                        tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                    <Tooltip content={<ChartTooltip/>}/>
                                    <Legend wrapperStyle={{fontSize: 12}}/>
                                    <Area {...areaProps} dataKey="balance" name={id === 'net' ? 'Net Worth' : 'Balance'}
                                        stroke={color} fill={'url(#' + id + '0)'} />
                                    <Area {...areaProps} dataKey="cumDeposit" name="Deposits" stroke="#f59e0b"
                                        fill={id === 'net' ? 'none' : 'url(#' + id + '1)'} />
                                    {comparisonLines(comparisons)}
                                </ComposedChart>
                            </ResponsiveContainer>
                        ) : <div className={styles.empty}>Not enough data</div>}
                    </div>
                ))}

                <div className={styles.chartCard}>
                    <h3 className={styles.chartTitle}>Monthly Income vs Expense (12m)</h3>
                    {budget.length > 0 ? (
                        <ResponsiveContainer width="100%" height={260} minWidth={0}>
                            <BarChart data={budget} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                                <XAxis dataKey="month" tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                                       tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                <Tooltip content={<ChartTooltip/>}/>
                                <Legend wrapperStyle={{fontSize: 12}}/>
                                <Bar dataKey="income" name="Income" fill="#22c55e" radius={[2, 2, 0, 0]} isAnimationActive={false}/>
                                <Bar dataKey="expense" name="Expense" fill="#ef4444" radius={[2, 2, 0, 0]} isAnimationActive={false}/>
                            </BarChart>
                        </ResponsiveContainer>
                    ) : <div className={styles.empty}>No budget data</div>}
                </div>

                <div className={styles.chartCard}>
                    <h3 className={styles.chartTitle}>Asset Allocation</h3>
                    {allocation.length > 0
                        ? <AllocationPie data={allocation}/>
                        : <div className={styles.empty}>No wallets</div>}
                </div>

                <div className={`${styles.chartCard} ${styles.chartCardWide}`}>
                    <h3 className={styles.chartTitle}>Monthly Returns Heatmap (Investments)</h3>
                    <ReturnsHeatmap heatmap={heatmap}/>
                </div>
            </div>
        </>
    )
}

// ── Balance tab ───────────────────────────────────────────────────────────────

function WalletTileTitle({w}: { w: WalletTimeSeriesEntry }) {
    const rr = w.returnRate !== 0 ? ` (${PCT(w.returnRate)})` : ''
    return <h3 className={styles.chartTitle}>{w.walletName}{rr}</h3>
}

interface WalletTabProps {
    earnings: boolean
    wallets: WalletTimeSeriesEntry[]
    displayWallets: WalletTimeSeriesEntry[]
    comparisons: Set<Comparison>
}

function WalletCharts({wallets, comparisons, earnings = false}: {
    wallets: WalletTimeSeriesEntry[]
    comparisons: Set<Comparison>
    earnings?: boolean
}) {
    const color = earnings ? '#22c55e' : '#6366f1'
    return (
        <div className={styles.walletGrid}>
            {wallets.map(w => (
                <div key={w.walletId} className={styles.walletTile}>
                    <WalletTileTitle w={w}/>
                    {w.series.length > 1 ? (
                        <ResponsiveContainer width="100%" height={180} minWidth={0}>
                            <ComposedChart data={earnings ? w.series.map(earningsPoint) : w.series} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id={'wallet-' + w.walletId} x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={color} stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor={color} stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                                <XAxis dataKey="date" tick={{fontSize: 10, fill: '#888'}} tickLine={false}/>
                                <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                                       tick={{fontSize: 10, fill: '#888'}} tickLine={false}/>
                                <Tooltip content={<ChartTooltip/>}/>
                                <Area {...areaProps} dataKey={earnings ? 'earnings' : 'balance'}
                                    name={earnings ? 'Earnings' : 'Balance'} stroke={color}
                                    fill={'url(#wallet-' + w.walletId + ')'} />
                                {!earnings && <Area {...areaProps} dataKey="cumDeposit" name="Deposits"
                                    stroke="#f59e0b" fill="none" strokeWidth={1.5} strokeDasharray="4 2" />}
                                {comparisonLines(comparisons)}
                            </ComposedChart>
                        </ResponsiveContainer>
                    ) : <div className={styles.empty} style={{height: 80}}>Not enough data</div>}
                </div>
            ))}
            {!wallets.length && <div className={styles.empty}>No wallets</div>}
        </div>
    )
}

function WalletTab({wallets, displayWallets, comparisons, earnings}: WalletTabProps) {
    const total = walletTotals(wallets)
    const investments = walletTotals(wallets.filter(wallet => wallet.isInvestment))
    const savings = walletTotals(wallets.filter(wallet => !wallet.isInvestment))
    const rate = earnings ? 'Profit Rate' : 'Return Rate'

    return (
        <>
            <div className={styles.kpiRow} style={{padding: '12px 16px 0'}}>
                {!earnings && <>
                    <KpiCard label="Total Balance" value={PLN(total.balance)}/>
                    <KpiCard label="Total Deposits" value={PLN(total.deposits)}/>
                </>}
                <KpiCard label="Total Profit" value={PLN(total.profit)} sub={PCT(total.rate)}
                    trend={total.profit >= 0 ? 'positive' : 'negative'}
                    info="Combined profit from investments and savings accounts."/>
                <KpiCard label={'Investments ' + rate} value={PCT(investments.rate)} sub={PLN(investments.profit)}
                    trend={investments.rate >= 0 ? 'positive' : 'negative'}
                    info="Profit rate and nominal return from investment wallets only."/>
                <KpiCard label={'Savings ' + rate} value={PCT(savings.rate)} sub={PLN(savings.profit)}
                    trend={savings.rate >= 0 ? 'positive' : 'negative'}
                    info="Interest rate and growth from savings and cash wallets only."/>
            </div>
            <WalletCharts wallets={displayWallets} comparisons={comparisons} earnings={earnings}/>
        </>
    )
}

export function DashboardPage() {
    const [data, setData] = useState<DashboardData | null>(null)
    const [loading, setLoading] = useState(true)
    const [filter, setFilter] = useState<Filter>('ALL')
    const [activeTab, setActiveTab] = useState<InnerTab>('Dashboard')
    const [fireGoal, setFireGoal] = useState(1_500_000)
    const [aggMode, setAggMode] = useState<AggMode>('All Wallets')
    const [period, setPeriod] = useState<PeriodAgg>('Monthly')
    const [fromDate, setFromDate] = useState('')
    const [toDate, setToDate] = useState('')

    const [comparisons, setComparisons] = useState(new Set<Comparison>())
    const [selectedWalletIds, setSelectedWalletIds] = useState<Set<string>>(new Set())

    useEffect(() => {
        setLoading(true)
        let active = true
        investDashboardApi.get()
            .then((res) => {
                if (!active) return
                setData(res.data)
                const allDates = res.data.walletSeries.flatMap(w => w.series.map(p => p.date)).sort()
                if (allDates.length > 0) {
                    setFromDate(allDates[0])
                    setToDate(allDates[allDates.length - 1])
                }
                setSelectedWalletIds(new Set(res.data.walletSeries.map(w => w.walletId)))
            })
            .catch(() => { if (active) setData(null) })
            .finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [])

    const investSeries = useMemo(
        () => filterSeries(data?.investTimeSeries ?? [], filter),
        [data, filter],
    )
    const netWorthSeries = useMemo(
        () => filterSeries(data?.netWorthTimeSeries ?? [], filter),
        [data, filter],
    )
    const ppkSeries = useMemo(
        () => filterSeries(data?.ppkTimeSeries ?? [], filter),
        [data, filter],
    )
    const investFundSeries = useMemo(
        () => filterSeries(data?.investFundTimeSeries ?? [], filter),
        [data, filter],
    )

    const filteredProcessedWallets = useMemo(() => {
        if (!data) return []
        const filteredWallets = data.walletSeries.filter(w => selectedWalletIds.has(w.walletId))
        return filteredWallets.map(w => ({
            ...w,
            series: applyPeriodAgg(applyDateRange(w.series, fromDate, toDate), period),
        }))
    }, [data, period, fromDate, toDate, selectedWalletIds])

    const displayWalletSeries = useMemo(() => {
        if (aggMode === 'One Wallet' && filteredProcessedWallets.length > 0) {
            return [aggregateAllWallets(filteredProcessedWallets)]
        }
        return filteredProcessedWallets
    }, [aggMode, filteredProcessedWallets])

    if (loading) return <div className={styles.loading}>Loading dashboard…</div>
    if (!data) return <div className={styles.empty}>Failed to load dashboard</div>

    const showWalletFilter = activeTab === 'Balance' || activeTab === 'Earnings'

    return (
        <div className={styles.page}>
            {/* Inner tab navigation */}
            <div className={styles.innerTabRow}>
                {INNER_TABS.map((t) => (
                    <Button key={t} variant={t === activeTab ? 'primary' : 'ghost'} aria-pressed={t === activeTab}
                        onClick={() => setActiveTab(t)}>{t}</Button>
                ))}
            </div>

            {/* Quick filter — Dashboard only */}
            {activeTab === 'Dashboard' && <FilterRow filter={filter} onChange={setFilter}/>}

            {/* Wallet filter — Balance / Earnings */}
            {showWalletFilter && (
                <WalletFilterPanel
                    aggMode={aggMode} period={period} fromDate={fromDate} toDate={toDate}
                    onAggMode={setAggMode} onPeriod={setPeriod}
                    onFromDate={setFromDate} onToDate={setToDate}
                    allWallets={data.walletSeries}
                    selectedWalletIds={selectedWalletIds}
                    onChangeSelectedWallets={setSelectedWalletIds}
                />
            )}

            {/* Index comparison options */}
            {(activeTab === 'Dashboard' || activeTab === 'Balance' || activeTab === 'Earnings') && (
                <div className={styles.walletSelectionRow}>
                    <span className={styles.walletFilterLabel}>Compare with:</span>
                    {benchmarks.map(({key, label}) => (
                        <Checkbox key={key} checked={comparisons.has(key)}
                            label={key === 'fixedDeposit3_5' ? 'Bank ' + label : label}
                            onChange={() => setComparisons(current => toggleSet(current, key))}/>
                    ))}
                </div>
            )}

            {/* Tab content */}
            <div className={styles.tabContent}>
                {activeTab === 'Dashboard' && (
                    <DashboardTab
                        data={data}
                        investSeries={investSeries}
                        netWorthSeries={netWorthSeries}
                        ppkSeries={ppkSeries}
                        investFundSeries={investFundSeries}
                        comparisons={comparisons}
                    />
                )}
                {showWalletFilter && (
                    <WalletTab wallets={filteredProcessedWallets} displayWallets={displayWalletSeries}
                        comparisons={comparisons} earnings={activeTab === 'Earnings'}/>
                )}
                {activeTab === 'FIRE' && (
                    <FireTab
                        kpi={data.kpi}
                        fireGoal={fireGoal}
                        onGoalChange={setFireGoal}
                        historicalSeries={data.netWorthTimeSeries}
                    />
                )}
                {activeTab === 'Short Term Strategies' && <StrategiesTab/>}
            </div>
        </div>
    )
}
