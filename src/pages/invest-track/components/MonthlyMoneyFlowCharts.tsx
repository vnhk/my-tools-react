import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MoneyFlow } from '../../../api/investments'
import styles from './MonthlyMoneyFlowCharts.module.css'

interface MonthlyMoneyFlowChartsProps {
  current?: MoneyFlow
  previous?: MoneyFlow
}

function MonthlyFlowChart({ title, data }: { title: string; data?: MoneyFlow }) {
  const rows = [
    { name: 'Cash', value: Number(data?.cashFlow ?? 0) },
    { name: 'Card + Bank', value: Number(data?.bankFlow ?? 0) },
  ]

  return (
    <article className={styles.card}>
      <h3>{title}</h3>
      <div className={styles.chart}>
        {data ? <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey="name" tick={{ fill: 'var(--color-text-secondary)', fontSize: 12 }} />
            <YAxis tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} />
            <ReferenceLine y={0} stroke="var(--color-text-tertiary)" />
            <Tooltip formatter={(value) => `${Number(value).toFixed(2)} PLN`} />
            <Bar dataKey="value" name="Net Flow" radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {rows.map((row) => (
                <Cell
                  key={row.name}
                  fill={row.value > 0 ? 'var(--color-success)' : row.value < 0 ? 'var(--color-danger)' : 'var(--color-text-tertiary)'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer> : <div className={styles.noData}>Loading monthly flow…</div>}
      </div>
      <div className={styles.legend}>
        <span><i className={styles.positive} /> Positive</span>
        <span><i className={styles.negative} /> Negative</span>
      </div>
    </article>
  )
}

export function MonthlyMoneyFlowCharts({ current, previous }: MonthlyMoneyFlowChartsProps) {
  const now = new Date()
  const currentLabel = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(now)
  const previousLabel = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' })
    .format(new Date(now.getFullYear(), now.getMonth() - 1, 1))

  return (
    <section className={styles.grid} aria-label="Current and previous month money flow">
      <MonthlyFlowChart title={`Current Month — ${currentLabel}`} data={current} />
      <MonthlyFlowChart title={`Previous Month — ${previousLabel}`} data={previous} />
    </section>
  )
}
