import {localDate} from '../../utils/localDate'
import { useEffect, useRef, useState } from 'react'
import { useNotification } from '../../components/ui/Notification'
import { ColumnVisibilityChooser } from '../../components/table/ColumnVisibilityChooser'
import { useColumnVisibility, type ColumnVisibilityOption } from '../../hooks/useColumnVisibility'
import { stockReportApi, type StockDto, type StockReportDto } from '../../api/investments'
import { CustomSelect } from '../../components/fields/CustomSelect'
import styles from './StockReportPage.module.css'

type Tab = 'best' | 'good' | 'risky'

const STOCK_COLUMNS: ColumnVisibilityOption[] = [
  { key: 'symbol', label: 'Symbol' }, { key: 'change', label: 'Change %' },
  { key: 'transactions', label: 'Transactions' }, { key: 'morningDiff', label: 'Diff vs Morning (%)' },
]

function StockTable({ tableId, title, stocks, morningMap }: {
  tableId: string
  title: string
  stocks: StockDto[]
  morningMap?: Record<string, number>
}) {
  const columns = morningMap ? STOCK_COLUMNS : STOCK_COLUMNS.slice(0, 3)
  const visibility = useColumnVisibility(tableId, columns)
  const [search, setSearch] = useState('')
  const filtered = search
    ? stocks.filter(s => s.symbol.toLowerCase().includes(search.toLowerCase()))
    : stocks
  const sorted = [...filtered].sort((a, b) => (b.changePercent ?? 0) - (a.changePercent ?? 0))

  return (
    <div className={styles.tableBlock}>
      <div className={styles.tableTitle}>{title}<ColumnVisibilityChooser columns={columns} isVisible={visibility.isVisible} onToggle={visibility.toggle} onReset={visibility.reset} /></div>
      <input
        className={styles.searchInput}
        placeholder="Search symbol..."
        value={search}
        onChange={e => setSearch(e.target.value)}
      />
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              {visibility.isVisible(STOCK_COLUMNS[0]) && <th>Symbol</th>}
              {visibility.isVisible(STOCK_COLUMNS[1]) && <th>Change %</th>}
              {visibility.isVisible(STOCK_COLUMNS[2]) && <th>Transactions</th>}
              {morningMap && visibility.isVisible(STOCK_COLUMNS[3]) && <th>Diff vs Morning (%)</th>}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr><td colSpan={columns.filter(visibility.isVisible).length} className={styles.empty}>No data</td></tr>
            ) : sorted.map(s => {
              const pct = Number(s.changePercent ?? 0)
              const diff = morningMap ? (morningMap[s.symbol] != null ? pct - morningMap[s.symbol] : null) : null
              return (
                <tr key={s.symbol}>
                  {visibility.isVisible(STOCK_COLUMNS[0]) && <td className={styles.symbol}>{s.symbol}</td>}
                  {visibility.isVisible(STOCK_COLUMNS[1]) && <td className={pct >= 0 ? styles.positive : styles.negative}>
                    {pct >= 0 ? '+' : ''}{pct.toFixed(2)}%
                  </td>}
                  {visibility.isVisible(STOCK_COLUMNS[2]) && <td>{s.transactions ?? '—'}</td>}
                  {morningMap && visibility.isVisible(STOCK_COLUMNS[3]) && (
                    <td className={diff == null ? '' : diff >= 0 ? styles.positive : styles.negative}>
                      {diff == null ? '—' : (diff >= 0 ? '+' : '') + diff.toFixed(2) + '%'}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function TabContent({ report, tab }: { report: StockReportDto; tab: Tab }) {
  let main: StockDto[]
  let good: StockDto[]
  let bad: StockDto[]
  let probability: number | null

  if (tab === 'best') {
    main = report.bestToInvest
    good = report.goodInvestmentsBasedOnBestRecommendation
    bad = report.badInvestmentsBasedOnBestRecommendation
    probability = report.goodInvestmentProbabilityBasedOnBestToday != null
      ? Number(report.goodInvestmentProbabilityBasedOnBestToday) * 100 : null
  } else if (tab === 'good') {
    main = report.goodToInvest
    good = report.goodInvestmentsBasedOnGoodRecommendation
    bad = report.badInvestmentsBasedOnGoodRecommendation
    probability = report.goodInvestmentProbabilityBasedOnGoodToday != null
      ? Number(report.goodInvestmentProbabilityBasedOnGoodToday) * 100 : null
  } else {
    main = report.riskyToInvest
    good = report.goodInvestmentsBasedOnRiskyRecommendation
    bad = report.badInvestmentsBasedOnRiskyRecommendation
    probability = report.goodInvestmentProbabilityBasedOnRiskyToday != null
      ? Number(report.goodInvestmentProbabilityBasedOnRiskyToday) * 100 : null
  }

  const morningMap = Object.fromEntries(main.map(s => [s.symbol, Number(s.changePercent ?? 0)]))

  const label = tab === 'best' ? 'Best' : tab === 'good' ? 'Good' : 'Risky'

  if (!main.length) {
    return <div className={styles.empty}>No stocks found for today. Data may not be loaded yet.</div>
  }

  return (
    <div className={styles.tabContent}>
      <StockTable tableId={`stock-report-main-${tab}`} title={`${label} to invest today`} stocks={main} />
      {good.length > 0 && (
        <>
          {probability != null && (
            <div className={styles.probability}>
              Probability of good investment today: <strong>{probability.toFixed(1)}%</strong>
            </div>
          )}
          <StockTable
            tableId={`stock-report-morning-${tab}`}
            title="Good investments based on recommendations"
            stocks={good}
            morningMap={morningMap}
          />
          <StockTable
            tableId={`stock-report-evening-${tab}`}
            title="Bad investments based on recommendations"
            stocks={bad}
            morningMap={morningMap}
          />
        </>
      )}
    </div>
  )
}

export function StockReportPage() {
  const { showSuccess, showError } = useNotification()
  const [strategies, setStrategies] = useState<string[]>([])
  const [strategy, setStrategy] = useState('')
  const [date, setDate] = useState(localDate())
  const [report, setReport] = useState<StockReportDto | null>(null)
  const [loading, setLoading] = useState(false)
  const [triggering, setTriggering] = useState<'morning' | 'evening' | null>(null)
  const [tab, setTab] = useState<Tab>('best')
  const loadRef = useRef(0)

  useEffect(() => {
    stockReportApi.getStrategies()
      .then(res => {
        const list: string[] = res.data
        setStrategies(list)
        if (list.length) setStrategy(list[0])
      })
      .catch(() => showError('Failed to load strategies'))
  }, [showError])

  useEffect(() => {
    if (!strategy) return
    const id = ++loadRef.current
    setLoading(true)
    stockReportApi.getReport(date, strategy)
      .then(res => { if (loadRef.current === id) setReport(res.data) })
      .catch(() => showError('Failed to load report'))
      .finally(() => { if (loadRef.current === id) setLoading(false) })
  }, [date, strategy, showError])

  const trigger = (type: 'morning' | 'evening') => {
    setTriggering(type)
    const fn = type === 'morning' ? stockReportApi.triggerMorning : stockReportApi.triggerEvening
    fn()
      .then(() => showSuccess(`${type === 'morning' ? 'Morning' : 'Evening'} report generation started`))
      .catch(() => showError('Failed to trigger report'))
      .finally(() => setTriggering(null))
  }

  const totalProb = report?.goodInvestmentTotalProbabilityBasedOnToday != null
    ? Number(report.goodInvestmentTotalProbabilityBasedOnToday) * 100 : null

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <button
          className={`${styles.toolBtn} ${styles.primary}`}
          onClick={() => trigger('morning')}
          disabled={triggering != null}
        >
          {triggering === 'morning' ? 'Loading...' : 'Trigger Morning'}
        </button>
        <button
          className={`${styles.toolBtn} ${styles.warning}`}
          onClick={() => trigger('evening')}
          disabled={triggering != null}
        >
          {triggering === 'evening' ? 'Loading...' : 'Trigger Evening'}
        </button>
        <CustomSelect
          className={styles.select}
          options={strategies.map(s => ({ value: s, label: s }))}
          value={strategy}
          onChange={setStrategy}
        />
        <input
          type="date"
          className={styles.dateInput}
          value={date}
          onChange={e => setDate(e.target.value)}
        />
      </div>

      {totalProb != null && (
        <div className={styles.totalProb}>
          Total probability of good investment today: <strong>{totalProb.toFixed(1)}%</strong>
        </div>
      )}

      <div className={styles.innerTabRow}>
        {(['best', 'good', 'risky'] as Tab[]).map(t => (
          <button
            key={t}
            className={`${styles.innerTabBtn} ${tab === t ? styles.innerTabActive : ''}`}
            onClick={() => setTab(t)}
          >
            {t === 'best' ? 'Best' : t === 'good' ? 'Good' : 'Risky'} to invest today
          </button>
        ))}
      </div>

      <div className={styles.content}>
        {loading && <div className={styles.empty}>Loading...</div>}
        {!loading && !report && <div className={styles.empty}>Select a strategy and date to load report</div>}
        {!loading && report && <TabContent report={report} tab={tab} />}
      </div>
    </div>
  )
}
