import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { dietApi, DietDayDto } from '../../../api/cookBook'
import { activityCredit, burned, plus, Session, today, scheduled } from './model'
import { useJournal } from './useJournal'
import { Button } from './ui'
import s from './fitness.module.css'
export function DietTraining({ day }: { day: DietDayDto }) {
  const {
    data: { sessions, draft, plans, activePlan },
    editActivity,
  } = useJournal()
  const p = plans.find((x) => x.id === activePlan)
  const planDay = p && scheduled(p, day.date)
  const kcal = burned(sessions, day.date)
  const source = day.activityKcal == null ? 'Workouts' : day.activitySource || 'Manual'
  return (
    <div className={s.line}>
      <Link to="/cook-book/goals">Weight goals</Link>
      <Link to={'/cook-book/health?date=' + day.date}>Check in</Link>
      <div>
        <strong>
          Activity credit · +
          {activityCredit(day.activityKcal, source, kcal, day.activityKcalPercent).toFixed(0)} kcal
        </strong>
        <p>
          Base {day.targetKcal ?? '—'} · Manual {day.activityKcal ?? '—'} · Workouts {kcal} · {source} at{' '}
          {day.activityKcalPercent ?? 100}%
        </p>
        <Button onClick={() => editActivity(day)}>Edit activity</Button>
        {sessions
          .filter((w) => w.date === day.date)
          .map((w) => (
            <Link key={w.id} to={'/cook-book/history?date=' + day.date + '#' + w.id}>
              {w.name} · {w.kcal ? w.kcal + ' kcal' : 'Add calories'}{' '}
            </Link>
          ))}
      </div>
      {planDay && <span>{planDay.items.length ? 'Planned · ' + planDay.name : 'Rest day'}</span>}
      <Link to={'/cook-book/workouts?date=' + day.date}>
        {draft
          ? 'Resume ' + draft.name + ' · ' + draft.date
          : planDay?.items.length
            ? 'Start ' + planDay.name
            : 'Start workout'}
      </Link>
    </div>
  )
}
export function TrainingWeek() {
  const {
    data: { sessions },
  } = useJournal()
  const week = sessions.filter((w) => w.date >= plus(today(), -6) && w.date <= today())
  return (
    <p>
      <Link to="/cook-book/goals">Weight goals</Link> · Last 7 days · {week.length} workouts ·{' '}
      {Math.round(week.reduce((n, w) => n + w.ended - w.started, 0) / 60000)} min
    </p>
  )
}
export function CreditPreview({ w }: { w: Session }) {
  const [d, set] = useState<DietDayDto>()
  const { data } = useJournal()
  useEffect(() => {
    let current = true
    set(undefined)
    if (navigator.onLine && w.date)
      dietApi
        .getDay(w.date)
        .then((r) => {
          if (current) set(r.data)
        })
        .catch(() => {})
    return () => {
      current = false
    }
  }, [w.date])
  if (!d) return <p>Diet will update after sync.</p>
  const credit = activityCredit(
    d.activityKcal,
    d.activitySource,
    burned(
      data.sessions.filter((v) => v.id !== w.id),
      w.date,
    ) + Number(w.kcal),
    d.activityKcalPercent,
  )
  return (
    <p>
      Diet · +{credit.toFixed(0)} kcal total activity credit{' '}
      {d.activityKcal != null && !['Workouts', 'Separate'].includes(d.activitySource || '')
        ? '· Manual total already covers workouts'
        : ''}
    </p>
  )
}
