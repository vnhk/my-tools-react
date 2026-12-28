import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { type AssetSnapshot, type WalletSnapshot } from '../../../api/investments'
import styles from '../WalletDetailPage.module.css'

interface HistoryProps {
  snapshots: (AssetSnapshot | WalletSnapshot)[]
  currency?: string
  portfolio?: boolean
}

export function SnapshotHistory({ snapshots, currency = 'PLN', portfolio = false }: HistoryProps) {
  if (!snapshots.length) return null
  const label = portfolio ? 'Portfolio Value' : 'Value'
  const color = portfolio ? '#6366f1' : '#38bdf8'
  const gradient = portfolio ? 'walletBalGrad' : 'assetValGrad'
  const data = snapshots.map(item => ({
    date: item.snapshotDate,
    value: Number('portfolioValue' in item ? item.portfolioValue : item.assetValue),
  }))
  return <div className={styles.chartSection}>
    <div className={styles.chartTitle}>{portfolio ? 'Portfolio Value History' : 'Valuation History'}</div>
    <ResponsiveContainer width="100%" height={260} minWidth={0}>
      <AreaChart data={data} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.35} />
            <stop offset="95%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#888' }} tickLine={false} />
        <YAxis tickFormatter={v => v >= 1000 ? (v / 1000).toFixed(0) + 'k' : String(v)}
          tick={{ fontSize: 11, fill: '#888' }} tickLine={false} />
        <Tooltip content={({ active, payload, label: date }) => active && payload?.length ? (
          <div className={styles.tooltip}>
            <div className={styles.tooltipLabel}>{date}</div>
            <div style={{ color: portfolio ? '#a5b4fc' : color, fontWeight: 600, fontSize: 12 }}>
              {label}: {Number(payload[0].value).toFixed(2)} {currency}
            </div>
          </div>
        ) : null} />
        <Area type="monotone" dataKey="value" name={portfolio ? label : 'Asset Value'}
          stroke={color} fill={'url(#' + gradient + ')'} strokeWidth={2}
          dot={{ r: 3, fill: color }} activeDot={{ r: 5 }} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  </div>
}
