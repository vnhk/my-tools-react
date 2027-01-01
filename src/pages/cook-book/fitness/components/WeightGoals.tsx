import { useState } from 'react'
import { ButtonLink } from '../../../../components/ui/Button'
import { DynamicForm } from '../../../../components/ui/DynamicForm'
import { useWeight } from '../useWeight'
import { directions, goal, type Goal, goalProgress, today, validGoal } from '../model'
import { useFitness } from '../useFitness'
import { Button, Field } from '../ui'
import { GoalChart } from './GoalChart'
import s from '../fitness.module.css'

const goalFields: Record<string, keyof Goal> = {
  startDate: 'start',
  targetDate: 'end',
  baselineKg: 'base',
  targetKg: 'target',
  upperKg: 'upper',
}

type Apply = (goal: Goal) => Promise<void>

export function WeightEditor({ initial, existing, apply, close }: {
  initial?: Goal
  existing: boolean
  apply: Apply
  close: () => void
}) {
  const [draft, edit] = useState(initial ?? goal)
  const { measurement, error } = useWeight(draft.start)
  const g = { ...draft, base: draft.base || String(measurement?.kg ?? '') }
  return (
    <section className={s.panel}>
      <h2>Weight goal</h2>
      <div className={s.directions} role="group" aria-label="Weight goal direction">
        {directions.map((direction) => (
          <Button
            key={direction}
            variant={g.direction === direction ? 'primary' : 'secondary'}
            aria-pressed={g.direction === direction}
            onClick={() =>
              edit({ ...draft, direction, upper: direction === directions[2] ? draft.upper : '' })
            }
          >
            {direction}
          </Button>
        ))}
      </div>
      <DynamicForm
        className={s.grid}
        entityName="HealthGoal"
        mode={existing ? 'edit' : 'save'}
        skip={g.direction === directions[2] ? ['targetKg'] : ['upperKg']}
        values={{
          startDate: g.start,
          targetDate: g.end,
          baselineKg: draft.base,
          targetKg: g.target,
          upperKg: g.upper,
        }}
        onChange={(field, value) => {
          const key = goalFields[field]
          if (key) edit({ ...draft, [key]: String(value ?? ''), ...(key === 'start' ? { base: '' } : {}) })
        }}
      />
      {g.direction === directions[2] && (
        <Field
          label="Lower bound (kg)"
          type="number"
          value={g.target}
          on={(target) => edit({ ...draft, target })}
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
        <Button onClick={close}>Cancel</Button>
      </div>
    </section>
  )
}

export function WeightCard({ goal: v, filter, weights, error, open, apply }: {
  goal: Goal
  filter: string
  weights: { date: string; kg: number }[]
  error: boolean
  open: (v: Goal) => void
  apply: Apply
}) {
  const { data: { goals }, save } = useFitness()
  const points = weights.filter(w => w.date >= v.start && (!v.end || w.date <= v.end))
    .map(w => ({ date: w.date, value: w.kg }))
  const reached = points.find(p => goalProgress(v, p.value).reached)
  const status = v.status === 'Paused' ? 'Archived' : reached || v.status === 'Completed' ? 'Achieved' : 'Active'
  if (filter !== 'All' && filter !== status) return null
  return (
    <section className={s.goal}>
      <div className={s.heading}>
        <h3>{v.direction}</h3>
        <strong>{status}</strong>
      </div>
      <h2>{v.base} kg → {v.target}{v.direction === directions[2] ? '–' + v.upper : ''} kg</h2>
      <p>From {v.start}{v.end && ' · Until ' + v.end}</p>
      {reached && <p>Reached on {reached.date}</p>}
      {error && <p role="alert">Unable to load weigh-ins</p>}
      <GoalChart points={points} target={+v.target} upper={v.upper ? +v.upper : undefined} format={n => n + ' kg'} />
      <div className={s.row}>
        {v.status !== 'Completed' && (
          <>
            <Button onClick={() => open(v)}>Edit goal</Button>
            <Button onClick={() => apply({ ...v, status: v.status === 'Active' ? 'Paused' : 'Active' })}>
              {v.status === 'Active' ? 'Archive' : 'Resume'}
            </Button>
            <Button onClick={() => apply({ ...v, status: 'Completed' })}>Complete</Button>
          </>
        )}
        <ButtonLink to={'/cook-book/diet?date=' + today()}>Review daily targets</ButtonLink>
        {v.direction !== directions[2] && (
          <Button
            onClick={() =>
              open({ ...goal(), direction: directions[2], target: v.target, upper: v.target })
            }
          >
            Set maintenance range
          </Button>
        )}
        <Button variant="danger" onClick={async () => {
          if (confirm('Delete this goal? Your weigh-ins will stay.'))
            await save({ goals: goals.filter(x => x.id !== v.id) })
        }}>Delete</Button>
      </div>
    </section>
  )
}
