import { ButtonLink } from '../../../components/ui/Button'
import { useEffect, useState } from 'react'
import { dietApi, DietDayDto } from '../../../api/cookBook'
import { activityCredit, burned, plus, Session, today, scheduled } from './model'
import { useFitness } from './useFitness'
import { Button } from './ui'
import s from './fitness.module.css'
export function DietTraining({ day }: { day: DietDayDto }) {
  const {
    data: { sessions, draft, plans, activePlan },
    editActivity,
  } = useFitness()
  const p = plans.find((x) => x.id === activePlan)
  const planDay = p && scheduled(p, day.date)
  const kcal = burned(sessions, day.date)
  const source = day.activityKcal == null ? 'Workouts' : day.activitySource || 'Manual'
  return (
    <section className={s.activity} aria-label="Daily activity">
      <div className={s.heading}>
        <div>
          <strong>
            Activity credit · +
            {activityCredit(day.activityKcal, source, kcal, day.activityKcalPercent).toFixed(0)} kcal
          </strong>
          <p>
            {source === 'Manual'
              ? 'Manual daily total'
              : source === 'Separate'
                ? 'Manual plus workouts'
                : 'From workouts'}{' '}
            at {day.activityKcalPercent ?? 100}%
          </p>
        </div>
        <Button onClick={() => editActivity(day)}>Edit activity</Button>
      </div>
      <details>
        <summary>Calorie breakdown</summary>
        <dl>
          {[
            ['Base target', day.targetKcal],
            ['Manual', day.activityKcal],
            ['Workouts', kcal],
          ].map(([label, n]) => (
            <div className={s.heading} key={label}>
              <dt>{label}</dt>
              <dd>{n == null ? 'Not set' : n + ' kcal'}</dd>
            </div>
          ))}
        </dl>
      </details>
      {sessions
        .filter((w) => w.date === day.date)
        .map((w) => (
          <ButtonLink key={w.id} to={'/cook-book/history?date=' + day.date + '#' + w.id}>
            {w.name} · {w.kcal ? w.kcal + ' kcal' : 'Add calories'}
          </ButtonLink>
        ))}
      <div className={s.heading}>
        <ButtonLink to={'/cook-book/workouts?date=' + day.date}>
          {draft ? 'Resume ' + draft.name : planDay?.items.length ? 'Start ' + planDay.name : 'Start workout'}
        </ButtonLink>
        <ButtonLink to={'/cook-book/health?date=' + day.date}>Check in</ButtonLink>
      </div>
    </section>
  )
}
export function TrainingWeek() {
  const {
    data: { sessions },
  } = useFitness()
  const week = sessions.filter((w) => w.date >= plus(today(), -6) && w.date <= today())
  return (
    <section className={s.panel}>
      <h3>Training this week</h3>
      <p>
        {week.length} workouts in the last 7 days,{' '}
        {Math.round(week.reduce((n, w) => n + w.ended - w.started, 0) / 60000)} minutes total.
      </p>
      <div className={s.dashboardLinks}>
        <ButtonLink to="/cook-book/workouts">Workouts</ButtonLink>
        <ButtonLink to="/cook-book/history">History</ButtonLink>
      </div>
    </section>
  )
}
export function CreditPreview({ w }: { w: Session }) {
  const [d, set] = useState<DietDayDto>()
  const { data } = useFitness()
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
