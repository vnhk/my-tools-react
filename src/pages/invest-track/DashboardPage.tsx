import {Fragment, useEffect, useMemo, useState} from 'react'
import {
    Area,
    AreaChart,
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
import {applyPeriodAgg} from './components/seriesUtils'
import {FireTab} from './components/FireTab'
import {StrategiesTab} from './components/StrategiesTab'
import {AllocationPie} from './components/AllocationPie'

// ── helpers ───────────────────────────────────────────────────────────────────

const QUICK_FILTERS = ['MTD', 'YTD', '1Y', '3Y', '5Y', 'ALL'] as const
type Filter = typeof QUICK_FILTERS[number]

const INNER_TABS = ['Dashboard', 'Balance', 'Earnings', 'FIRE', 'Short Term Strategies'] as const
type InnerTab = typeof INNER_TABS[number]

type PeriodAgg = 'Monthly' | 'Two-Monthly' | 'Quarterly' | 'Half-Yearly' | 'Yearly'
const PERIOD_OPTS: PeriodAgg[] = ['Monthly', 'Two-Monthly', 'Quarterly', 'Half-Yearly', 'Yearly']
const AGG_OPTS = ['All Wallets', 'One Wallet'] as const
type AggMode = typeof AGG_OPTS[number]

function applyDateRange(series: TimeSeriesPoint[], from: string, to: string): TimeSeriesPoint[] {
    return series.filter(p => (!from || p.date >= from) && (!to || p.date <= to))
}

function aggregateAllWallets(walletSeries: WalletTimeSeriesEntry[]): WalletTimeSeriesEntry {
    const allDatesSet = new Set<string>()
    for (const w of walletSeries) w.series.forEach(p => allDatesSet.add(p.date))
    const allDates = [...allDatesSet].sort()
    const aggregated: TimeSeriesPoint[] = allDates.map(date => {
        let totalBalance = 0, totalCumDeposit = 0
        for (const w of walletSeries) {
            const pts = w.series.filter(p => p.date <= date)
            if (pts.length > 0) {
                const last = pts[pts.length - 1]
                totalBalance += last.balance
                totalCumDeposit += last.cumDeposit
            }
        }
        return {date, balance: totalBalance, cumDeposit: totalCumDeposit}
    })
    const last = aggregated[aggregated.length - 1]
    const returnRate = last && last.cumDeposit > 0
        ? ((last.balance - last.cumDeposit) / last.cumDeposit) * 100 : 0
    return {
        walletId: 'aggregated',
        walletName: 'Aggregated Wallet',
        isInvestment: true,
        returnRate,
        series: aggregated,
    }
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
    return series.filter((p) => new Date(p.date) >= cutoff)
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

function CurrencyTooltip({active, payload, label}: any) {
    if (!active || !payload?.length) return null
    return (
        <div className={styles.tooltip}>
            <p className={styles.tooltipLabel}>{label}</p>
            {payload.map((p: any) => (
                <p key={p.name} style={{color: p.color, margin: '2px 0', fontSize: 12}}>
                    {p.name}: {PLN(p.value)}
                </p>
            ))}
        </div>
    )
}

function FilterRow({filter, onChange}: { filter: Filter; onChange: (f: Filter) => void }) {
    return (
        <div className={styles.filterRow}>
            {QUICK_FILTERS.map((f) => (
                <button
                    key={f}
                    className={`${styles.filterBtn} ${f === filter ? styles.filterActive : ''}`}
                    onClick={() => onChange(f)}
                >{f}</button>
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
                <span className={styles.walletFilterLabel}>From:</span>
                <input type="date" className={styles.walletFilterDate} value={fromDate}
                       onChange={e => onFromDate(e.target.value)}/>
                <span className={styles.walletFilterLabel}>To:</span>
                <input type="date" className={styles.walletFilterDate} value={toDate}
                       onChange={e => onToDate(e.target.value)}/>
            </div>
            <div className={styles.walletSelectionRow}>
                <span className={styles.walletFilterLabel}>Include Wallets:</span>
                {allWallets.map(w => {
                    const checked = selectedWalletIds.has(w.walletId)
                    return (
                        <label key={w.walletId} className={styles.checkboxLabel}>
                            <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                    const copy = new Set(selectedWalletIds)
                                    if (checked) {
                                        if (copy.size > 1) copy.delete(w.walletId)
                                    } else {
                                        copy.add(w.walletId)
                                    }
                                    onChangeSelectedWallets(copy)
                                }}
                            />
                            <span>{w.walletName}</span>
                        </label>
                    )
                })}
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
    showSp500: boolean
    showWig20: boolean
    showNasdaq: boolean
    showDji: boolean
    showBankFixed3_5: boolean
}

function DashboardTab({
                          data,
                          investSeries,
                          netWorthSeries,
                          ppkSeries,
                          investFundSeries,
                          showSp500,
                          showWig20,
                          showNasdaq,
                          showDji,
                          showBankFixed3_5
                      }: DashboardTabProps) {
    const {kpi, allocation, heatmap, budget} = data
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
                <div className={styles.chartCard}>
                    <h3 className={styles.chartTitle}>Investment Portfolio: Balance vs Deposits</h3>
                    {investSeries.length > 1 ? (
                        <ResponsiveContainer width="100%" height={260} minWidth={0}>
                            <AreaChart data={investSeries} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="balGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                                    </linearGradient>
                                    <linearGradient id="depGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                                <XAxis dataKey="date" tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                                       tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                <Tooltip content={<CurrencyTooltip/>}/>
                                <Legend wrapperStyle={{fontSize: 12}}/>
                                <Area type="monotone" dataKey="balance" name="Balance" stroke="#6366f1"
                                      fill="url(#balGrad)" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls/>
                                <Area type="monotone" dataKey="cumDeposit" name="Deposits" stroke="#f59e0b"
                                      fill="url(#depGrad)" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls/>
                                {showSp500 && <Line type="monotone" dataKey="sp500" name="S&P 500" stroke="#ec4899"
                                                    strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showBankFixed3_5 &&
                                    <Line type="monotone" dataKey="fixedDeposit3_5" name="Fixed Deposit 3.5%"
                                          stroke="#d7f63b"
                                          strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showWig20 && <Line type="monotone" dataKey="wig20" name="WIG20" stroke="#3b82f6"
                                                    strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showNasdaq && <Line type="monotone" dataKey="nasdaq" name="NASDAQ-100" stroke="#06b6d4"
                                                     strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showDji && <Line type="monotone" dataKey="dji" name="Dow Jones" stroke="#a855f7"
                                                  strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                            </AreaChart>
                        </ResponsiveContainer>
                    ) : <div className={styles.empty}>Not enough data</div>}
                </div>

                <div className={styles.chartCard}>
                    <h3 className={styles.chartTitle}>Net Worth (All Wallets)</h3>
                    {netWorthSeries.length > 1 ? (
                        <ResponsiveContainer width="100%" height={260} minWidth={0}>
                            <AreaChart data={netWorthSeries} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                                <XAxis dataKey="date" tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                                       tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                <Tooltip content={<CurrencyTooltip/>}/>
                                <Legend wrapperStyle={{fontSize: 12}}/>
                                <Area type="monotone" dataKey="balance" name="Net Worth" stroke="#22c55e"
                                      fill="url(#nwGrad)" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls/>
                                <Area type="monotone" dataKey="cumDeposit" name="Deposits" stroke="#f59e0b"
                                      strokeWidth={2} dot={false} fill="none" isAnimationActive={false} connectNulls/>
                                {showSp500 && <Line type="monotone" dataKey="sp500" name="S&P 500" stroke="#ec4899"
                                                    strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showWig20 && <Line type="monotone" dataKey="wig20" name="WIG20" stroke="#3b82f6"
                                                    strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showBankFixed3_5 &&
                                    <Line type="monotone" dataKey="fixedDeposit3_5" name="Fixed Bank Deposit 3.5%"
                                          stroke="#d7f63b"
                                          strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showNasdaq && <Line type="monotone" dataKey="nasdaq" name="NASDAQ-100" stroke="#06b6d4"
                                                     strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showDji && <Line type="monotone" dataKey="dji" name="Dow Jones" stroke="#a855f7"
                                                  strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                            </AreaChart>
                        </ResponsiveContainer>
                    ) : <div className={styles.empty}>Not enough data</div>}
                </div>

                <div className={styles.chartCard}>
                    <h3 className={styles.chartTitle}>PPK: Balance vs Deposits</h3>
                    {ppkSeries.length > 1 ? (
                        <ResponsiveContainer width="100%" height={260} minWidth={0}>
                            <AreaChart data={ppkSeries} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="ppkBalGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                                    </linearGradient>
                                    <linearGradient id="ppkDepGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                                <XAxis dataKey="date" tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                                       tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                <Tooltip content={<CurrencyTooltip/>}/>
                                <Legend wrapperStyle={{fontSize: 12}}/>
                                <Area type="monotone" dataKey="balance" name="Balance" stroke="#06b6d4"
                                      fill="url(#ppkBalGrad)" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls/>
                                <Area type="monotone" dataKey="cumDeposit" name="Deposits" stroke="#f59e0b"
                                      fill="url(#ppkDepGrad)" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls/>
                                {showSp500 && <Line type="monotone" dataKey="sp500" name="S&P 500" stroke="#ec4899"
                                                    strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showBankFixed3_5 &&
                                    <Line type="monotone" dataKey="fixedDeposit3_5" name="Fixed Deposit 3.5%"
                                          stroke="#d7f63b"
                                          strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showWig20 && <Line type="monotone" dataKey="wig20" name="WIG20" stroke="#3b82f6"
                                                    strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showNasdaq && <Line type="monotone" dataKey="nasdaq" name="NASDAQ-100" stroke="#06b6d4"
                                                     strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showDji && <Line type="monotone" dataKey="dji" name="Dow Jones" stroke="#a855f7"
                                                  strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                            </AreaChart>
                        </ResponsiveContainer>
                    ) : <div className={styles.empty}>Not enough data</div>}
                </div>

                <div className={styles.chartCard}>
                    <h3 className={styles.chartTitle}>Investment Funds: Balance vs Deposits</h3>
                    {investFundSeries.length > 1 ? (
                        <ResponsiveContainer width="100%" height={260} minWidth={0}>
                            <AreaChart data={investFundSeries} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="fundBalGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                                    </linearGradient>
                                    <linearGradient id="fundDepGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                                <XAxis dataKey="date" tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                                       tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                <Tooltip content={<CurrencyTooltip/>}/>
                                <Legend wrapperStyle={{fontSize: 12}}/>
                                <Area type="monotone" dataKey="balance" name="Balance" stroke="#a855f7"
                                      fill="url(#fundBalGrad)" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls/>
                                <Area type="monotone" dataKey="cumDeposit" name="Deposits" stroke="#f59e0b"
                                      fill="url(#fundDepGrad)" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls/>
                                {showSp500 && <Line type="monotone" dataKey="sp500" name="S&P 500" stroke="#ec4899"
                                                    strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showBankFixed3_5 &&
                                    <Line type="monotone" dataKey="fixedDeposit3_5" name="Fixed Deposit 3.5%"
                                          stroke="#d7f63b"
                                          strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showWig20 && <Line type="monotone" dataKey="wig20" name="WIG20" stroke="#3b82f6"
                                                    strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showNasdaq && <Line type="monotone" dataKey="nasdaq" name="NASDAQ-100" stroke="#06b6d4"
                                                     strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                {showDji && <Line type="monotone" dataKey="dji" name="Dow Jones" stroke="#a855f7"
                                                  strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                            </AreaChart>
                        </ResponsiveContainer>
                    ) : <div className={styles.empty}>Not enough data</div>}
                </div>

                <div className={styles.chartCard}>
                    <h3 className={styles.chartTitle}>Monthly Income vs Expense (12m)</h3>
                    {budget.length > 0 ? (
                        <ResponsiveContainer width="100%" height={260} minWidth={0}>
                            <BarChart data={budget} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                                <XAxis dataKey="month" tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                                       tick={{fontSize: 11, fill: '#888'}} tickLine={false}/>
                                <Tooltip content={<CurrencyTooltip/>}/>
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

function BalanceTab({wallets, displayWallets, showSp500, showWig20, showNasdaq, showDji, showBankFixed3_5}: {
    wallets: WalletTimeSeriesEntry[]
    displayWallets: WalletTimeSeriesEntry[]
    showSp500: boolean
    showWig20: boolean
    showNasdaq: boolean
    showDji: boolean
    showBankFixed3_5: boolean
}) {
    const totalBalance = wallets.reduce((s, w) => s + (w.series[w.series.length - 1]?.balance ?? 0), 0)
    const totalDeposit = wallets.reduce((s, w) => s + (w.series[w.series.length - 1]?.cumDeposit ?? 0), 0)
    const totalProfit = totalBalance - totalDeposit
    const totalReturnPct = totalDeposit > 0 ? (totalProfit / totalDeposit) * 100 : 0

    const investWallets = wallets.filter(w => w.isInvestment)
    const savingsWallets = wallets.filter(w => !w.isInvestment)

    const investBalance = investWallets.reduce((s, w) => s + (w.series[w.series.length - 1]?.balance ?? 0), 0)
    const investDeposit = investWallets.reduce((s, w) => s + (w.series[w.series.length - 1]?.cumDeposit ?? 0), 0)
    const investProfit = investBalance - investDeposit
    const investReturnPct = investDeposit > 0 ? (investProfit / investDeposit) * 100 : 0

    const savingsBalance = savingsWallets.reduce((s, w) => s + (w.series[w.series.length - 1]?.balance ?? 0), 0)
    const savingsDeposit = savingsWallets.reduce((s, w) => s + (w.series[w.series.length - 1]?.cumDeposit ?? 0), 0)
    const savingsProfit = savingsBalance - savingsDeposit
    const savingsReturnPct = savingsDeposit > 0 ? (savingsProfit / savingsDeposit) * 100 : 0

    return (
        <>
            <div className={styles.kpiRow} style={{padding: '12px 16px 0'}}>
                <KpiCard label="Total Balance" value={PLN(totalBalance)}/>
                <KpiCard label="Total Deposits" value={PLN(totalDeposit)}/>
                <KpiCard label="Total Profit" value={PLN(totalProfit)}
                         sub={PCT(totalReturnPct)}
                         trend={totalProfit >= 0 ? 'positive' : 'negative'}
                         info="Combined profit from all wallets (both investment returns and savings accounts interest/growth)."/>
                <KpiCard label="Investments Return Rate" value={PCT(investReturnPct)}
                         sub={PLN(investProfit)}
                         trend={investReturnPct >= 0 ? 'positive' : 'negative'}
                         info="Profit rate and nominal return from investment wallets only."/>
                <KpiCard label="Savings Return Rate" value={PCT(savingsReturnPct)}
                         sub={PLN(savingsProfit)}
                         trend={savingsReturnPct >= 0 ? 'positive' : 'negative'}
                         info="Interest rate and growth from savings and cash wallets only."/>
            </div>
            <div className={styles.walletGrid}>
                {displayWallets.map(w => (
                    <div key={w.walletId} className={styles.walletTile}>
                        <WalletTileTitle w={w}/>
                        {w.series.length > 1 ? (
                            <ResponsiveContainer width="100%" height={180} minWidth={0}>
                                <AreaChart data={w.series} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id={`bg-${w.walletId}`} x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                                    <XAxis dataKey="date" tick={{fontSize: 10, fill: '#888'}} tickLine={false}/>
                                    <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                                           tick={{fontSize: 10, fill: '#888'}} tickLine={false}/>
                                    <Tooltip content={<CurrencyTooltip/>}/>
                                    <Area type="monotone" dataKey="balance" name="Balance" stroke="#6366f1"
                                          fill={`url(#bg-${w.walletId})`} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls/>
                                    <Area type="monotone" dataKey="cumDeposit" name="Deposits" stroke="#f59e0b"
                                          fill="none" strokeWidth={1.5} dot={false} strokeDasharray="4 2" isAnimationActive={false} connectNulls/>
                                    {showSp500 && <Line type="monotone" dataKey="sp500" name="S&P 500" stroke="#ec4899"
                                                        strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                    {showWig20 && <Line type="monotone" dataKey="wig20" name="WIG20" stroke="#3b82f6"
                                                        strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                    {showBankFixed3_5 &&
                                        <Line type="monotone" dataKey="fixedDeposit3_5" name="Fixed Deposit 3.5%" stroke="#d7f63b"
                                              strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                    {showNasdaq &&
                                        <Line type="monotone" dataKey="nasdaq" name="NASDAQ-100" stroke="#06b6d4"
                                              strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                    {showDji && <Line type="monotone" dataKey="dji" name="Dow Jones" stroke="#a855f7"
                                                      strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                </AreaChart>
                            </ResponsiveContainer>
                        ) : <div className={styles.empty} style={{height: 80}}>Not enough data</div>}
                    </div>
                ))}
                {displayWallets.length === 0 && <div className={styles.empty}>No wallets</div>}
            </div>
        </>
    )
}

// ── Earnings tab ──────────────────────────────────────────────────────────────

function EarningsTab({wallets, displayWallets, showSp500, showWig20, showNasdaq, showDji, showBankFixed3_5}: {
    wallets: WalletTimeSeriesEntry[]
    displayWallets: WalletTimeSeriesEntry[]
    showSp500: boolean
    showWig20: boolean
    showNasdaq: boolean
    showDji: boolean
    showBankFixed3_5: boolean
}) {
    const walletsWithEarnings = displayWallets.map(w => ({
        ...w,
        series: w.series.map(p => ({
            ...p,
            earnings: p.balance - p.cumDeposit,
            sp500_earnings: (p as any).sp500 != null ? (p as any).sp500 - p.cumDeposit : null,
            wig20_earnings: (p as any).wig20 != null ? (p as any).wig20 - p.cumDeposit : null,
            nasdaq_earnings: (p as any).nasdaq != null ? (p as any).nasdaq - p.cumDeposit : null,
            dji_earnings: (p as any).dji != null ? (p as any).dji - p.cumDeposit : null,
            fixedDeposit3_5_earnings: (p as any).fixedDeposit3_5 != null ? (p as any).fixedDeposit3_5 - p.cumDeposit : null,
        })),
    }))

    const investWallets = wallets.filter(w => w.isInvestment)
    const savingsWallets = wallets.filter(w => !w.isInvestment)

    const investEarnings = investWallets.reduce((s, w) => {
        const last = w.series[w.series.length - 1]
        return s + ((last?.balance ?? 0) - (last?.cumDeposit ?? 0))
    }, 0)
    const investDeposit = investWallets.reduce((s, w) => s + (w.series[w.series.length - 1]?.cumDeposit ?? 0), 0)
    const investReturnPct = investDeposit > 0 ? (investEarnings / investDeposit) * 100 : 0

    const savingsEarnings = savingsWallets.reduce((s, w) => {
        const last = w.series[w.series.length - 1]
        return s + ((last?.balance ?? 0) - (last?.cumDeposit ?? 0))
    }, 0)
    const savingsDeposit = savingsWallets.reduce((s, w) => s + (w.series[w.series.length - 1]?.cumDeposit ?? 0), 0)
    const savingsReturnPct = savingsDeposit > 0 ? (savingsEarnings / savingsDeposit) * 100 : 0

    const totalEarnings = investEarnings + savingsEarnings
    const totalDeposit = investDeposit + savingsDeposit
    const totalReturnPct = totalDeposit > 0 ? (totalEarnings / totalDeposit) * 100 : 0

    return (
        <>
            <div className={styles.kpiRow} style={{padding: '12px 16px 0'}}>
                <KpiCard label="Total Profit" value={PLN(totalEarnings)}
                         sub={PCT(totalReturnPct)}
                         trend={totalEarnings >= 0 ? 'positive' : 'negative'}
                         info="Combined profit from all wallets (both investment returns and savings accounts interest/growth)."/>
                <KpiCard label="Investments Profit Rate" value={PCT(investReturnPct)}
                         sub={PLN(investEarnings)}
                         trend={investReturnPct >= 0 ? 'positive' : 'negative'}
                         info="Profit rate and nominal gain from investment wallets only."/>
                <KpiCard label="Savings Profit Rate" value={PCT(savingsReturnPct)}
                         sub={PLN(savingsEarnings)}
                         trend={savingsReturnPct >= 0 ? 'positive' : 'negative'}
                         info="Interest rate and gain from savings and cash wallets only."/>
            </div>
            <div className={styles.walletGrid}>
                {walletsWithEarnings.map(w => (
                    <div key={w.walletId} className={styles.walletTile}>
                        <WalletTileTitle w={w}/>
                        {w.series.length > 1 ? (
                            <ResponsiveContainer width="100%" height={180} minWidth={0}>
                                <AreaChart data={w.series} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id={`eg-${w.walletId}`} x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                                    <XAxis dataKey="date" tick={{fontSize: 10, fill: '#888'}} tickLine={false}/>
                                    <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                                           tick={{fontSize: 10, fill: '#888'}} tickLine={false}/>
                                    <Tooltip content={<CurrencyTooltip/>}/>
                                    <Area type="monotone" dataKey="earnings" name="Earnings" stroke="#22c55e"
                                          fill={`url(#eg-${w.walletId})`} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls/>
                                    {showSp500 &&
                                        <Line type="monotone" dataKey="sp500_earnings" name="S&P 500" stroke="#ec4899"
                                              strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                    {showWig20 &&
                                        <Line type="monotone" dataKey="wig20_earnings" name="WIG20" stroke="#3b82f6"
                                              strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                    {showBankFixed3_5 &&
                                        <Line type="monotone" dataKey="fixedDeposit3_5_earnings"
                                              name="Fixed Deposit 3.5%" stroke="#d7f63b"
                                              strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                    {showNasdaq && <Line type="monotone" dataKey="nasdaq_earnings" name="NASDAQ-100"
                                                         stroke="#06b6d4" strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                    {showDji &&
                                        <Line type="monotone" dataKey="dji_earnings" name="Dow Jones" stroke="#a855f7"
                                              strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls/>}
                                </AreaChart>
                            </ResponsiveContainer>
                        ) : <div className={styles.empty} style={{height: 80}}>Not enough data</div>}
                    </div>
                ))}
                {walletsWithEarnings.length === 0 && <div className={styles.empty}>No wallets</div>}
            </div>
        </>
    )
}

// ── FIRE tab ──────────────────────────────────────────────────────────────────

// ── Main page ─────────────────────────────────────────────────────────────────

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

    const [showSp500, setShowSp500] = useState(false)
    const [showWig20, setShowWig20] = useState(false)
    const [showBankFixed3_5, setShowBankFixed3_5] = useState(false)
    const [showNasdaq, setShowNasdaq] = useState(false)
    const [showDji, setShowDji] = useState(false)
    const [selectedWalletIds, setSelectedWalletIds] = useState<Set<string>>(new Set())

    useEffect(() => {
        setLoading(true)
        investDashboardApi.get()
            .then((res) => {
                setData(res.data)
                const allDates = res.data.walletSeries.flatMap(w => w.series.map(p => p.date)).sort()
                if (allDates.length > 0) {
                    setFromDate(allDates[0])
                    setToDate(allDates[allDates.length - 1])
                }
                setSelectedWalletIds(new Set(res.data.walletSeries.map((w: any) => w.walletId)))
            })
            .finally(() => setLoading(false))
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
                    <button
                        key={t}
                        className={`${styles.innerTabBtn} ${t === activeTab ? styles.innerTabActive : ''}`}
                        onClick={() => setActiveTab(t)}
                    >{t}</button>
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
                    <label className={styles.checkboxLabel}>
                        <input type="checkbox" checked={showSp500} onChange={e => setShowSp500(e.target.checked)}/>
                        <span>S&P 500</span>
                    </label>
                    <label className={styles.checkboxLabel}>
                        <input type="checkbox" checked={showWig20} onChange={e => setShowWig20(e.target.checked)}/>
                        <span>WIG20</span>
                    </label>
                    <label className={styles.checkboxLabel}>
                        <input type="checkbox" checked={showBankFixed3_5}
                               onChange={e => setShowBankFixed3_5(e.target.checked)}/>
                        <span>Bank Fixed Deposit 3.5%</span>
                    </label>
                    <label className={styles.checkboxLabel}>
                        <input type="checkbox" checked={showNasdaq} onChange={e => setShowNasdaq(e.target.checked)}/>
                        <span>NASDAQ-100</span>
                    </label>
                    <label className={styles.checkboxLabel}>
                        <input type="checkbox" checked={showDji} onChange={e => setShowDji(e.target.checked)}/>
                        <span>Dow Jones</span>
                    </label>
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
                        showSp500={showSp500}
                        showWig20={showWig20}
                        showNasdaq={showNasdaq}
                        showDji={showDji}
                        showBankFixed3_5={showBankFixed3_5}
                    />
                )}
                {activeTab === 'Balance' && (
                    <BalanceTab
                        wallets={filteredProcessedWallets}
                        displayWallets={displayWalletSeries}
                        showSp500={showSp500}
                        showWig20={showWig20}
                        showNasdaq={showNasdaq}
                        showDji={showDji}
                        showBankFixed3_5={showBankFixed3_5}
                    />
                )}
                {activeTab === 'Earnings' && (
                    <EarningsTab
                        wallets={filteredProcessedWallets}
                        displayWallets={displayWalletSeries}
                        showSp500={showSp500}
                        showWig20={showWig20}
                        showNasdaq={showNasdaq}
                        showDji={showDji}
                        showBankFixed3_5={showBankFixed3_5}
                    />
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
