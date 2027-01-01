import { videoTime } from '../../../../utils/mediaTime'
import { today, upsert } from '../model'
import { exerciseMetrics, evaluate, formatValue, goalPoints, targetText, type PerformanceGoal } from '../performance'
import { useFitness } from '../useFitness'
import { Button } from '../ui'
import { GoalChart } from './GoalChart'
import s from '../fitness.module.css'

export function PerformanceCard({ goal: g, edit, filter }: {
  goal: PerformanceGoal
  edit: () => void
  filter: string
}) {
  const { data, save } = useFitness()
  const points = goalPoints(g, data)
  const { current, achieved, percent } = evaluate(g, points)
  const exercise = data.exercises.find(x => x.id === g.exerciseId)
  const name = g.metric === 'WORKOUTS' ? 'Workout frequency' : g.measurement || exercise?.name || 'Exercise'
  const incompatible = !!g.exerciseId && (!exercise || !exerciseMetrics(exercise, !!g.cadence).includes(g.metric))
  const status = g.archived ? 'Archived' : achieved ? 'Achieved' : 'Active'
  if (filter !== 'All' && filter !== status) return null
  const format = (v: number) => formatValue(g.metric, v)
  return (
    <section className={s.goal} aria-label={name}>
      <div className={s.heading}>
        <h3>{name}</h3>
        <strong>{status}</strong>
      </div>
      <h2>{targetText(g)}</h2>
      <p>From {g.startDate}{g.targetDate && ' · Until ' + g.targetDate}</p>
      <progress aria-label={name + ' progress'} value={percent} max={100} />
      <div className={s.row}>
        <span>{current ? (g.cadence ? 'Total ' : g.measurement ? 'Latest ' : 'Best ') + format(current.value)
          + (g.maxSeconds ? ' in ' + videoTime(current.seconds ?? 0) : '') + ' · ' + current.date + (current.until ? ' – ' + current.until : '')
          : g.startDate > today() ? 'Not started' : 'No qualifying results yet'}</span>
        <strong>{percent}%</strong>
      </div>
      {achieved ? <p>Reached on {achieved.date}</p> : g.targetDate && g.targetDate < today() && <p>Deadline passed</p>}
      {g.cadence && points.length > 1 && <p>Target met in {points.filter(p => p.reached).length} of {points.length} periods, including the latest.</p>}
      <GoalChart points={points} target={g.targetValue} format={format} withTime={!!g.maxSeconds} />
      {incompatible && <p role="alert">Exercise tracking changed. Edit this goal to select a compatible result.</p>}
      <div className={s.row}>
        <Button onClick={edit}>Edit goal</Button>
        <Button disabled={incompatible} onClick={() => save({ performanceGoals: upsert(data.performanceGoals, { ...g, archived: !g.archived }) })}>
          {g.archived ? 'Restore' : 'Archive'}
        </Button>
        <Button variant="danger" onClick={async () => {
          if (confirm('Delete this goal? Your measurements and workouts will stay.'))
            await save({ performanceGoals: data.performanceGoals.filter(v => v.id !== g.id) })
        }}>Delete</Button>
      </div>
    </section>
  )
}
