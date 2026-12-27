import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useWeight } from './useWeight'
import { directions, goal, Goal, today, updateGoals, validGoal } from './model'
import { useJournal } from './useJournal'
import { Button, Field } from './ui'
import s from './fitness.module.css'
export function Goals() {
  const {
    data: { goals },
    save,
  } = useJournal()
  const [draft, edit] = useState<Goal>()
  const { measurement, error } = useWeight(draft?.start || today())
  const apply = async (g: Goal) => {
    if (
      g.status === 'Active' &&
      goals.some((v) => v.status === 'Active' && v.id !== g.id) &&
      !confirm('Pause the current goal and activate this one?')
    )
      return
    if (await save({ goals: updateGoals(goals, g) })) edit(undefined)
  }
  const g = draft && { ...draft, base: draft.base || String(measurement?.kg ?? '') }
  if (g)
    return (
      <div className={s.stack}>
        <h2>Weight goal</h2>
        <div className={s.row}>
          {directions.map((direction) => (
            <Button
              key={direction}
              aria-pressed={g.direction === direction}
              onClick={() =>
                edit({ ...draft!, direction, upper: direction === directions[2] ? draft!.upper : '' })
              }
            >
              {direction}
            </Button>
          ))}
        </div>
        <div className={s.grid}>
          <Field
            label="Start date"
            type="date"
            value={g.start}
            on={(start) => edit({ ...g, start, base: '' })}
          />
          <Field
            label="Target date (optional)"
            type="date"
            value={g.end}
            on={(end) => edit({ ...draft!, end })}
          />
        </div>
        {measurement ? (
          <p>
            Latest weigh-in by start date · {measurement.kg} kg on {measurement.date}
          </p>
        ) : (
          <Link to={'/cook-book/health?date=' + g.start}>
            {error ? 'Unable to load weight' : 'Log a first weigh-in'}
          </Link>
        )}
        <div className={s.grid}>
          <Field
            label="Starting weight (kg)"
            type="number"
            value={draft!.base}
            on={(base) => edit({ ...g, base })}
          />
          <Field
            label={g.direction === directions[2] ? 'Lower bound (kg)' : 'Target weight (kg)'}
            type="number"
            value={g.target}
            on={(target) => edit({ ...draft!, target })}
          />
          {g.direction === directions[2] && (
            <Field
              label="Upper bound (kg)"
              type="number"
              value={g.upper}
              on={(upper) => edit({ ...draft!, upper })}
            />
          )}
        </div>
        <p>
          Starting weight · {g.base || '—'} kg. Saving leaves your calorie and macro targets unchanged. Review
          daily targets in Diet before changing them.
        </p>
        {g.target && !validGoal(g) && <p role="alert">Check dates, positive weights and target direction.</p>}
        <div className={s.row}>
          <Button variant="primary" disabled={!validGoal(g)} onClick={() => apply(g)}>
            Save goal
          </Button>
          <Button onClick={() => edit(undefined)}>Cancel</Button>
        </div>
      </div>
    )
  return (
    <div className={s.stack}>
      <div className={s.row}>
        <h2>Weight goals</h2>
        <Button variant="primary" onClick={() => edit(goal())}>
          New goal
        </Button>
      </div>
      <p>Latest weight · {measurement?.kg ?? '—'} kg</p>
      {goals.map((v) => (
        <section key={v.id} className={s.stack}>
          <h3>
            {v.direction} · {v.status}
          </h3>
          <p>
            {v.start} · {v.base} kg → {v.target}
            {v.direction === directions[2] ? '–' + v.upper : ''} kg {v.end && 'by ' + v.end}
          </p>
          <div className={s.row}>
            {v.status !== 'Completed' && (
              <>
                <Button onClick={() => edit(v)}>Edit goal</Button>
                <Button onClick={() => apply({ ...v, status: v.status === 'Active' ? 'Paused' : 'Active' })}>
                  {v.status === 'Active' ? 'Pause' : 'Resume'}
                </Button>
                <Button onClick={() => apply({ ...v, status: 'Completed' })}>Complete</Button>
              </>
            )}
            <Link to={'/cook-book/diet?date=' + today()}>Review daily targets</Link>
            {v.direction !== directions[2] && (
              <Button
                onClick={() =>
                  edit({ ...goal(), direction: directions[2], target: v.target, upper: v.target })
                }
              >
                Set maintenance range
              </Button>
            )}
          </div>
        </section>
      ))}
    </div>
  )
}
