import { TrainingTime, WorkoutTime } from './components/WorkoutTime'
import { workoutClock, resolveWorkoutTime, type WorkoutClock } from './workoutTime'
import { RemoveEntry } from './RemoveEntry'
import { ButtonLink } from '../../../components/ui/Button'
import { DynamicForm } from '../../../components/ui/DynamicForm'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { efforts, history, plus, scheduled, Session, start, timed, today, upsert, weighted } from './model'
import { useFitness } from './useFitness'
import { Summary } from './Summary'
import { CreditPreview } from './DietTraining'
import { Button, Field, Pick } from './ui'
import s from './fitness.module.css'
export function History() {
  const { data, save } = useFitness()
  const navigate = useNavigate()
  const [date, select] = useState(new URLSearchParams(location.search).get('date') || '')
  const [from, setFrom] = useState(date || plus(today(), -20)),
    [to, setTo] = useState(date || plus(today(), 7))
  const [exercise, choose] = useState('All'),
    [plan, filter] = useState('All')
  const [w, edit] = useState<Session>()
  const [clock, changeClock] = useState<WorkoutClock>()
  const p = data.plans.find((x) => x.id === (plan === 'All' ? data.activePlan : plan))
  const plans = new Map(data.plans.map((x) => [String(x.id), x.name]))
  data.sessions.forEach((w) => {
    if (w.planName && !plans.has(w.planId || w.planName)) plans.set(w.planId || w.planName, w.planName)
  })
  useEffect(() => {
    const target = document.getElementById(location.hash.slice(1))
    target?.focus()
  }, [data.sessions])
  const exercises = data.exercises
  const list = history(
    data.sessions,
    from,
    to,
    exercise === 'All' ? '' : exercise,
    plan === 'All' ? '' : plan,
  )
  if (w && clock) {
    const times = resolveWorkoutTime(w, clock)
    return (
      <div className={s.stack}>
        <h2>Correct workout</h2>
        <DynamicForm
          entityName="WorkoutSession"
          className={s.grid}
          mode="edit"
          values={w}
          skip={['name']}
          onChange={(field, value) => edit({ ...w, [field]: String(value ?? '') })}
        />
        <WorkoutTime value={clock} change={changeClock} times={times} />
        <CreditPreview w={w} />
        {w.items.map((a) => (
          <section key={a.id} className={s.stack}>
            <div className={s.heading}>
              <h3>{a.x.name}</h3>
              <RemoveEntry workout={w} item={a} apply={edit} />
            </div>
            {a.sets.map((r, j) => {
              const patch = (v: Partial<typeof r>) =>
                edit({ ...w, items: upsert(w.items, { ...a, sets: upsert(a.sets, { ...r, ...v }) }) })
              return (
                <div key={r.id} className={s.grid}>
                  {weighted(a.x) && (
                    <Field
                      label={'Set ' + (j + 1) + ' kg'}
                      type="number"
                      value={r.kg}
                      on={(v) => patch({ kg: +v })}
                    />
                  )}
                  {a.x.mode === 'Cardio' && (
                    <>
                      <Field
                        label="Distance (km)"
                        value={r.km ?? ''}
                        type="number"
                        on={(v) => patch({ km: v ? Math.max(0, +v) : undefined })}
                      />
                      <Field label="Route name" value={r.route || ''} on={(route) => patch({ route })} />
                    </>
                  )}
                  {timed(a.x) ? (
                    <Field
                      label="Seconds"
                      type="number"
                      value={r.seconds}
                      on={(v) => patch({ seconds: +v })}
                    />
                  ) : (
                    <Field label="Reps" type="number" value={r.reps} on={(v) => patch({ reps: +v })} />
                  )}
                  <Pick
                    label="Effort"
                    value={r.effort && !efforts.includes(r.effort) ? 'Keep recorded rating' : r.effort || 'Unrated'}
                    options={['Unrated', ...efforts, ...(r.effort && !efforts.includes(r.effort) ? ['Keep recorded rating'] : [])]}
                    on={(v) => { if (v !== 'Keep recorded rating') patch({ effort: v === 'Unrated' ? '' : v }) }}
                  />
                  <RemoveEntry workout={w} item={a} index={j} apply={edit} />
                </div>
              )
            })}
          </section>
        ))}
        <Button
          disabled={
            !times ||
            +w.kcal < 0 ||
            w.items.some((a) =>
              a.sets.some(
                (r) => r.kg < 0 || (timed(a.x) ? r.seconds <= 0 : r.reps <= 0 || !Number.isInteger(r.reps)),
              ),
            )
          }
          onClick={async () => {
            if (times && await save({ sessions: upsert(data.sessions, { ...w, ...times }) })) edit(undefined)
          }}
        >
          Save workout
        </Button>
        <Button onClick={() => edit(undefined)}>Cancel</Button>
      </div>
    )
  }
  const visible = list.filter(v => !date || v.date === date)
  return (
    <div className={s.stack}>
      <div className={s.heading}>
        <h1>Training history</h1>
        <ButtonLink to="/cook-book/workouts">Workouts</ButtonLink>
      </div>
      <details>
        <summary>Filters and calendar</summary>
        <div className={s.grid}>
          <Field
            label="From"
            type="date"
            value={from}
            on={(v) => {
              setFrom(v)
              select('')
            }}
          />
          <Field
            label="To"
            type="date"
            value={to}
            on={(v) => {
              setTo(v)
              select('')
            }}
          />
          <Pick
            label="Exercise"
            value={exercise}
            on={choose}
            options={['All', ...exercises.map((x) => ({ value: x.id, label: x.name + ' · ' + x.equipment }))]}
          />
          <Pick
            label="Plan"
            value={plan}
            on={filter}
            options={['All', ...Array.from(plans, ([value, label]) => ({ value, label }))]}
          />
        </div>
        <div className={s.calendar}>
          {Array.from({ length: 28 }, (_, i) => to && plus(to, i - 27))
            .filter((d) => d && d >= from)
            .map((d) => {
              const completed = list.some((x) => x.date === d)
              const planned = p && scheduled(p, d)
              return (
                <Button
                  key={d}
                  title={planned?.name}
                  aria-pressed={d === date}
                  onClick={() => select(d === date ? '' : d)}
                >
                  {d.slice(5)}
                  <br />
                  {completed ? 'Done' : !planned?.items.length ? 'Rest' : d < today() ? 'Missed' : 'Planned'}
                </Button>
              )
            })}
        </div>
      </details>
      {date && (
        <div className={s.heading}>
          <strong>{date}</strong>
          <Button
            onClick={() => {
              select('')
              setFrom(plus(date, -20))
              setTo(plus(date, 7))
            }}
          >
            Show surrounding days
          </Button>
        </div>
      )}
      <TrainingTime sessions={visible} />
      {!visible.length && <p>No workouts in this period.</p>}
      {visible.map((v) => (
          <article tabIndex={-1} id={v.id} key={v.id} className={s.panel}>
            <ButtonLink to={'/cook-book/diet?date=' + v.date}>Diet · {v.date}</ButtonLink>
            <Summary w={v} />
            <p>
              {v.notes && v.notes + ' · '}
              {v.kcal ? v.kcal + ' kcal' : 'Calories missing'}
            </p>
            <div className={s.row}>
              <Button onClick={() => { changeClock(workoutClock(v)); edit(v) }}>Correct</Button>
              <Button
                disabled={!!data.draft}
                onClick={async () => {
                  if (await save({ draft: start(v, v.planName, v.planId) })) navigate('/cook-book/workouts')
                }}
              >
                Repeat
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (confirm('Delete this workout?'))
                    save({ sessions: data.sessions.filter((x) => x.id !== v.id) })
                }}
              >
                Delete
              </Button>
            </div>
          </article>
        ))}
    </div>
  )
}
