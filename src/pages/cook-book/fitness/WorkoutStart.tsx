import { durationText } from './duration'
import { ButtonLink } from '../../../components/ui/Button'
import { Link, useSearchParams } from 'react-router-dom'
import { FaPlay, FaPlus, FaRedoAlt } from 'react-icons/fa'
import { advance, day, plus, scheduled, sessionForPlan, start, today, upsert, timed, workoutsOn } from './model'
import { DayWorkouts } from './components/DayWorkouts'
import { useFitness } from './useFitness'
import { Button } from './ui'
import { Summary } from './Summary'
import s from './fitness.module.css'

export function WorkoutStart() {
  const { data, save } = useFitness()
  const [params] = useSearchParams()
  const date = params.get('date') || today()
  const completed = workoutsOn(data.sessions, date)
  const plan = data.plans.find((x) => x.id === data.activePlan)
  const next = plan && (params.has('date') ? scheduled(plan, date) : plan.days[plan.index])
  const latest = [...data.sessions].sort((a, b) => b.ended - a.ended)[0]
  const week = Array.from({ length: 7 }, (_, i) => plus(date, i - 6))
  const counts = week.map((d) => data.sessions.filter((session) => session.date === d).length)
  const total = counts.reduce((sum, n) => sum + n, 0)
  const startFree = (
    <Button icon={<FaPlus />} size="lg" variant={next && !completed.length ? 'secondary' : 'primary'}
      onClick={() => save({ draft: start(day('Free workout'), '', '', date) })}>
      {completed.length ? 'Start another workout' : 'Start empty workout'}
    </Button>
  )
  return (
    <div className={s.stack}>
      <div className={s.heading}>
        <h1>Workouts</h1>
        <ButtonLink to={'/cook-book/diet?date=' + date}>Diet · {date}</ButtonLink>
      </div>
      <div className={s.split}>
        <section className={s.stack}>
          <div className={s.feature}>
            {completed.length > 0 && <>
              <DayWorkouts sessions={completed} date={date} />
              {startFree}
            </>}
            {next && plan ? (
              <>
                <span>{plan.name}</span>
                <h2>{next.name}</h2>
                {next.items.length ? (
                  <ol className={s.routine}>
                    {next.items.map((t) => (
                      <li key={t.id}>
                        <strong>{t.x.name}</strong>
                        <span>
                          {t.count} ×{' '}
                          {t.x.mode === 'Cardio' ? durationText(t.seconds) : timed(t.x)
                            ? t.seconds + ' s'
                            : (t.min === t.max ? t.min : t.min + '–' + t.max) + ' reps'}
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p>Rest day. Advance the plan when you are ready.</p>
                )}
                <Button
                  icon={next.items.length ? <FaPlay /> : undefined}
                  variant={completed.length ? 'secondary' : 'primary'}
                  size="lg"
                  onClick={() =>
                    save({
                      draft: sessionForPlan(plan, plan.days.indexOf(next), date),
                      plans:
                        !params.has('date') || plan.date === date
                          ? upsert(data.plans, advance(plan))
                          : data.plans,
                    })
                  }
                >
                  {next.items.length ? 'Start ' : 'Rest · '}
                  {next.name}
                </Button>
              </>
            ) : !completed.length && (
              <>
                <h2>{plan ? 'No session scheduled' : 'Start your workout'}</h2>
                <p>Choose your first exercise, then log each set as you go.</p>
              </>
            )}
            {!completed.length && startFree}
            <ButtonLink to="/cook-book/plans">{plan ? 'Manage training plans' : 'Create a training plan'}</ButtonLink>
          </div>
        </section>
        <aside className={s.stack}>
          <div className={s.week}>
            <div className={s.heading}>
              <h3>Last 7 days</h3>
              <span>
                {total} {total === 1 ? 'workout' : 'workouts'}
              </span>
            </div>
            <ol>
              {week.map((d, i) => (
                <li key={d}>
                  <span>{new Date(d + 'T12:00:00').toLocaleDateString('en', { weekday: 'short' })}</span>
                  <Link
                    aria-label={d + ', ' + counts[i] + ' workouts'}
                    data-trained={!!counts[i]}
                    to={'/cook-book/history?date=' + d}
                  >
                    {Number(d.slice(-2))}
                  </Link>
                </li>
              ))}
            </ol>
          </div>
          {latest ? (
            <section className={s.panel}>
              <div className={s.heading}>
                <h3>Last workout</h3>
                <ButtonLink to={'/cook-book/history?date=' + latest.date + '#' + latest.id}>{latest.date}</ButtonLink>
              </div>
              <Summary w={latest} />
              <div className={s.row}>
                <Button
                  icon={<FaRedoAlt />}
                  onClick={() => save({ draft: start(latest, latest.planName, latest.planId, date) })}
                >
                  Repeat workout
                </Button>
                <ButtonLink to={'/cook-book/health?date=' + latest.date}>Check in</ButtonLink>
                {latest.date !== date && (
                  <ButtonLink to={'/cook-book/diet?date=' + latest.date}>Diet · {latest.date}</ButtonLink>
                )}
              </div>
            </section>
          ) : (
            <p>Finished workouts will appear here. Select a day to see its history.</p>
          )}
        </aside>
      </div>
    </div>
  )
}
