import {TextField} from '../../components/fields/TextField'
import {Button} from '../../components/ui/Button'
import {today} from './fitness/model'
import {GoalProgress} from './fitness/GoalProgress'
import {Recovery} from './fitness/Health'
import {TrainingWeek} from './fitness/DietTraining'
import {useJournal} from './fitness/useJournal'
import { useEffect, useState } from 'react'
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ReferenceLine, Cell,
} from 'recharts'
import { useNotification } from '../../components/ui/Notification'
import { dietApi, type DashboardDto } from '../../api/cookBook'
import styles from './DietDashboardPage.module.css'

function todayStr() { return today() }
function daysAgo(n: number) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return today(d)
}

type GroupBy = 'DAY' | 'WEEK' | 'MONTH'

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={styles.card}>
      <div className={styles.cardTitle}>{title}</div>
      {children}
    </div>
  )
}

const TICK_STYLE = { fill: 'var(--color-text-secondary)', fontSize: 10 }
const GRID_STYLE = { stroke: 'var(--color-border)' }
const TOOLTIP_STYLE = {
  backgroundColor: 'var(--color-bg-elevated)',
  border: '1px solid var(--color-border-strong)',
  borderRadius: 8,
  fontSize: 12,
}

function buildBarData(labels: string[], values: (number | null)[]): { label: string; value: number | null }[] {
  return labels.map((l, i) => ({ label: l, value: values[i] ?? null }))
}

export function DietDashboardPage() {
  const {data:{goals},revision,activityVersion} = useJournal()
  const active = goals.find(g=>g.status==='Active')
  const targets = active ? [active.target,...(active.direction==='Maintain weight'?[active.upper]:[])] : []
  const { showNotification } = useNotification()
  const [from, setFrom] = useState(daysAgo(30))
  const [to, setTo] = useState(todayStr())
  const [groupBy, setGroupBy] = useState<GroupBy>('DAY')
  const [data, setData] = useState<DashboardDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState({from,to,groupBy})

  useEffect(() => {
    let current = true
    setLoading(true)
    dietApi.getDashboard(period.from, period.to, period.groupBy)
      .then(r => { if (current) setData(r.data) })
      .catch(() => { if (current) showNotification('Failed to load dashboard', 'error') })
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [period, revision, activityVersion, showNotification])

  const apply = () => setPeriod({ from, to, groupBy })

  if (!data && !loading) return <Button onClick={apply}>Retry dashboard</Button>

  const cd = data?.chartData
  const macro = data?.macroBreakdown
  const proj = data?.weightProjection
  const hasData = cd && cd.labels.length > 0

  // Activity chart data
  const activityData = hasData
    ? buildBarData(cd.labels, cd.activityKcal)
    : []

  // Deficit chart data
  const deficitData = hasData
    ? cd.labels.map((l, i) => ({ label: l, value: cd.deficit[i] ?? null }))
    : []

  // Calorie line data
  const calorieData = hasData
    ? cd.labels.map((l, i) => ({
        label: l,
        consumed: cd.consumedKcal[i],
        target: cd.targetKcal[i],
        tdee: cd.effectiveTdee[i],
      }))
    : []

  // Weight data
  const weightData = hasData
    ? cd.labels.map((l, i) => ({ label: l, weight: cd.weight[i] }))
    : []
  const hasWeight = weightData.some(d => d.weight != null)

  // Cumulative deficit
  let running = 0
  const cumulData = hasData
    ? cd.labels.map((l, i) => {
        running += cd.deficit[i] ?? 0
        return { label: l, cumul: Math.round(running * 10) / 10 }
      })
    : []

  // Macro bars
  const macroBarData = macro?.hasData
    ? [
        { name: 'Protein', consumed: macro.avgConsumedProtein, target: macro.avgTargetProtein },
        { name: 'Fat', consumed: macro.avgConsumedFat, target: macro.avgTargetFat },
        { name: 'Carbs', consumed: macro.avgConsumedCarbs, target: macro.avgTargetCarbs },
      ]
    : []

  // Weight projection
  const projData = proj && proj.projectedWeight.some(w => w != null)
    ? proj.labels.map((l, i) => ({
        label: l,
        actual: proj.actualWeight[i],
        projected: proj.projectedWeight[i],
      }))
    : []

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <span className={styles.groupLabel}>Group by:</span>
        {(['DAY', 'WEEK', 'MONTH'] as GroupBy[]).map(g => (
          <Button key={g} className={`${styles.groupBtn} ${groupBy === g ? styles.groupActive : ''}`}
            onClick={() => setGroupBy(g)}>{g.charAt(0) + g.slice(1).toLowerCase()}</Button>
        ))}
        <TextField aria-label="From" type="date" className={styles.datePick} value={from} onChange={e => setFrom(e.target.value)} />
        <span className={styles.muted}>–</span>
        <TextField aria-label="To" type="date" className={styles.datePick} value={to} onChange={e => setTo(e.target.value)} />
        <Button className={`${styles.btn} ${styles.primary}`} onClick={apply}>Apply</Button>
      </div>

      <GoalProgress/><TrainingWeek/><Recovery from={period.from} to={period.to} chart={period.groupBy==='DAY'?cd:undefined}/>
      <div className={styles.hint}>
        Energy balance · TDEE − consumed. Positive values indicate a deficit, negative values a surplus.
      </div>

      {loading && <div className={styles.loading}>Loading…</div>}

      {!loading && !hasData && (
        <div className={styles.empty}>No data for selected range.</div>
      )}

      {!loading && hasData && (
        <div className={styles.grid}>

          <ChartCard title="Activity Calories Burned">
            <ResponsiveContainer width="100%" height={220} minWidth={0}>
              <BarChart accessibilityLayer data={activityData} margin={{ top: 5, right: 15, left: -10, bottom: 5 }}>
                <CartesianGrid {...GRID_STYLE} />
                <XAxis dataKey="label" tick={TICK_STYLE} interval="preserveStartEnd" />
                <YAxis tick={TICK_STYLE} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="value" name="Activity kcal" fill="var(--color-primary)" radius={[3,3,0,0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Energy balance (kcal)">
            <ResponsiveContainer width="100%" height={220} minWidth={0}>
              <BarChart accessibilityLayer data={deficitData} margin={{ top: 5, right: 15, left: -10, bottom: 5 }}>
                <CartesianGrid {...GRID_STYLE} />
                <XAxis dataKey="label" tick={TICK_STYLE} interval="preserveStartEnd" />
                <YAxis tick={TICK_STYLE} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <ReferenceLine y={0} stroke="var(--color-border-strong)" />
                <Bar dataKey="value" name="Energy balance (kcal)" radius={[3,3,0,0]} isAnimationActive={false}>
                  {deficitData.map((entry, i) => (
                    <Cell key={i} fill={entry.value == null || entry.value >= 0 ? 'var(--color-info)' : 'var(--color-primary)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Calorie Intake vs Target vs TDEE">
            <ResponsiveContainer width="100%" height={220} minWidth={0}>
              <LineChart accessibilityLayer data={calorieData} margin={{ top: 5, right: 15, left: -10, bottom: 5 }}>
                <CartesianGrid {...GRID_STYLE} />
                <XAxis dataKey="label" tick={TICK_STYLE} interval="preserveStartEnd" />
                <YAxis tick={TICK_STYLE} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="consumed" name="Consumed" stroke="var(--color-primary)" dot={false} strokeWidth={2} isAnimationActive={false} connectNulls />
                <Line type="monotone" dataKey="target" name="Target" stroke="var(--color-warning)" dot={false} strokeWidth={1.5} strokeDasharray="4 3" isAnimationActive={false} connectNulls />
                <Line type="monotone" dataKey="tdee" name="TDEE" stroke="var(--color-info)" dot={false} strokeWidth={1.5} strokeDasharray="2 2" isAnimationActive={false} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Cumulative energy balance (kcal)">
            <ResponsiveContainer width="100%" height={220} minWidth={0}>
              <LineChart accessibilityLayer data={cumulData} margin={{ top: 5, right: 15, left: -10, bottom: 5 }}>
                <CartesianGrid {...GRID_STYLE} />
                <XAxis dataKey="label" tick={TICK_STYLE} interval="preserveStartEnd" />
                <YAxis tick={TICK_STYLE} />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(v) => [String(v) + ' kcal', 'Cumulative balance']}
                />
                <ReferenceLine y={0} stroke="var(--color-border-strong)" />
                <Line type="monotone" dataKey="cumul" name="Cumulative balance" stroke="var(--color-primary)" dot={false} strokeWidth={2} isAnimationActive={false} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {macro?.hasData && (
            <ChartCard title="Macro Breakdown — avg/day (Protein / Fat / Carbs)">
              <ResponsiveContainer width="100%" height={220} minWidth={0}>
                <BarChart accessibilityLayer data={macroBarData} margin={{ top: 5, right: 15, left: -10, bottom: 5 }}>
                  <CartesianGrid {...GRID_STYLE} />
                  <XAxis dataKey="name" tick={TICK_STYLE} />
                  <YAxis tick={TICK_STYLE} unit="g" />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="consumed" name="Consumed (g)" fill="var(--color-primary)" radius={[3,3,0,0]} isAnimationActive={false} />
                  <Bar dataKey="target" name="Target (g)" fill="var(--color-warning)" radius={[3,3,0,0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          )}

          {hasWeight && (
            <ChartCard title="Weight (kg)">
              <ResponsiveContainer width="100%" height={220} minWidth={0}>
                <LineChart accessibilityLayer data={weightData} margin={{ top: 5, right: 15, left: -10, bottom: 5 }}>
                  <CartesianGrid {...GRID_STYLE} />
                  <XAxis dataKey="label" tick={TICK_STYLE} interval="preserveStartEnd" />
                  <YAxis tick={TICK_STYLE} unit=" kg" domain={['auto', 'auto']} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  {targets.map((kg,i)=><ReferenceLine key={i} y={Number(kg)} ifOverflow="extendDomain" label={'Goal '+kg+' kg'} stroke="var(--color-warning)" strokeDasharray="2 4"/>)}
                  <Line type="monotone" dataKey="weight" name="Weight (kg)" stroke="var(--color-info)" dot={{ r: 3 }} strokeWidth={2} connectNulls isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
          )}

          {projData.length > 0 && proj && (
            <ChartCard title={`Estimated weight — 13 weeks (average balance ${proj.avgDailyDeficit.toFixed(0)} kcal/day → ${proj.weeklyWeightChange >= 0 ? '-' : '+'}${Math.abs(proj.weeklyWeightChange).toFixed(2)} kg/week)`}>
              <ResponsiveContainer width="100%" height={220} minWidth={0}>
                <LineChart accessibilityLayer data={projData} margin={{ top: 5, right: 15, left: -10, bottom: 5 }}>
                  <CartesianGrid {...GRID_STYLE} />
                  <XAxis dataKey="label" tick={TICK_STYLE} interval="preserveStartEnd" />
                  <YAxis tick={TICK_STYLE} unit=" kg" domain={['auto', 'auto']} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {targets.map((kg,i)=><ReferenceLine key={i} y={Number(kg)} ifOverflow="extendDomain" label={'Goal '+kg+' kg'} stroke="var(--color-warning)" strokeDasharray="2 4"/>)}
                  <Line type="monotone" dataKey="actual" name="Actual" stroke="var(--color-info)" dot={{ r: 3 }} strokeWidth={2} connectNulls isAnimationActive={false} />
                  <Line type="monotone" dataKey="projected" name="Projected" stroke="var(--color-primary)" strokeDasharray="5 3" dot={false} strokeWidth={1.5} connectNulls isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
          )}
        </div>
      )}
    </div>
  )
}
