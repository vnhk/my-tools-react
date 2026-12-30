import { ButtonLink } from '../../../components/ui/Button'
import { DynamicForm } from '../../../components/ui/DynamicForm'
import { useState } from 'react'
import { useWeight } from './useWeight'
import { directions, goal, Goal, today, updateGoals, validGoal } from './model'
import { useFitness } from './useFitness'
import { Button, Field } from './ui'
import s from './fitness.module.css'
const goalFields: Record<string, keyof Goal> = {
  startDate: 'start',
  targetDate: 'end',
  baselineKg: 'base',
  targetKg: 'target',
  upperKg: 'upper',
}
export function Goals() {
  const {
    data: { goals },
    save,
  } = useFitness()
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
        <div className={s.directions} role="group" aria-label="Weight goal direction">
          {directions.map((direction) => (
            <Button
              key={direction}
              variant={g.direction === direction ? 'primary' : 'secondary'}
              aria-pressed={g.direction === direction}
              onClick={() =>
                edit({ ...draft!, direction, upper: direction === directions[2] ? draft!.upper : '' })
              }
            >
              {direction}
            </Button>
          ))}
        </div>
        <DynamicForm
          className={s.grid}
          entityName="HealthGoal"
          mode={goals.some((x) => x.id === g.id) ? 'edit' : 'save'}
          skip={g.direction === directions[2] ? ['targetKg'] : ['upperKg']}
          values={{
            startDate: g.start,
            targetDate: g.end,
            baselineKg: draft!.base,
            targetKg: g.target,
            upperKg: g.upper,
          }}
          onChange={(field, value) => {
            const key = goalFields[field]
            if (key) edit({ ...draft!, [key]: String(value ?? ''), ...(key === 'start' ? { base: '' } : {}) })
          }}
        />
        {g.direction === directions[2] && (
          <Field
            label="Lower bound (kg)"
            type="number"
            value={g.target}
            on={(target) => edit({ ...draft!, target })}
          />
        )}
        {measurement ? (
          <p>
            Latest weigh-in by start date · {measurement.kg} kg on {measurement.date}
          </p>
        ) : (
          <ButtonLink to={'/cook-book/health?date=' + g.start}>
            {error ? 'Unable to load weight' : 'Log a first weigh-in'}
          </ButtonLink>
        )}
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
      <div className={s.heading}>
        <h1>Weight goals</h1>
        <Button variant="primary" onClick={() => edit(goal())}>
          New goal
        </Button>
      </div>
      <p>Latest weight · {measurement?.kg ?? '—'} kg</p>
      {!goals.length && (
        <p>Set a target to lose, gain or maintain weight. Your progress will appear in Diet.</p>
      )}
      {goals.map((v) => (
        <section key={v.id} className={s.panel}>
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
            <ButtonLink to={'/cook-book/diet?date=' + today()}>Review daily targets</ButtonLink>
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
