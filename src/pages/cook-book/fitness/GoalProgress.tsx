import { Link } from 'react-router-dom'
import { useWeight } from './useWeight'
import { useFitness } from './useFitness'
import { goalProgress, today } from './model'
import s from './fitness.module.css'
export function GoalProgress({ date = today(), refresh }: { date?: string; refresh?: number | null }) {
  const g = useFitness().data.goals.find((v) => v.status === 'Active')
  const { measurement, error } = useWeight(g ? date : '', refresh)
  if (!g)
    return (
      <div className={s.dashboardLinks}>
        <Link to="/cook-book/goals">Set a weight goal</Link>
      </div>
    )
  const latest = measurement && measurement.date >= g.start ? measurement : undefined
  const p = goalProgress(g, latest?.kg ?? +g.base)
  return (
    <section className={s.goal}>
      <div className={s.row}>
        <strong>{g.direction}</strong>
        <span>
          Start {g.base} kg · Goal {g.target}
          {p.percent === null ? '–' + g.upper : ''} kg {g.end && 'by ' + g.end}
        </span>
      </div>
      {date < g.start ? (
        <p>Starts {g.start}</p>
      ) : error ? (
        <p>Unable to load weigh-ins</p>
      ) : (
        <>
          {p.percent !== null && <progress aria-label="Weight goal progress" value={p.percent} max={100} />}
          <div className={s.row}>
            <strong>{latest ? latest.kg + ' kg · ' + latest.date : 'No weigh-in since start'}</strong>
            {p.percent !== null && <span>{p.percent}%</span>}
            {!latest && p.percent === null
              ? 'Log a weight to compare with your range'
              : p.reached
                ? p.percent === null
                  ? 'In range'
                  : 'Goal reached'
                : p.remaining.toFixed(1) + ' kg remaining'}
          </div>
        </>
      )}
      <div className={s.row}>
        <Link to={'/cook-book/health?date=' + date}>Weigh in</Link>
        <Link to="/cook-book/goals">{p.reached ? 'Review goal' : 'Edit goals'}</Link>
      </div>
    </section>
  )
}
