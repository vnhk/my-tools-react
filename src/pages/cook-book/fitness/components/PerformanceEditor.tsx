import { DurationFields } from './DurationFields'
import { durationParts, durationSeconds } from '../duration'
import { useState } from 'react'
import { DynamicForm } from '../../../../components/ui/DynamicForm'
import { ChoiceButtons } from '../../../../components/ui/ChoiceButtons'
import { today, upsert } from '../model'
import type { Period } from '../goalPeriods'
import {
  distanceMetric, secondsTarget, exerciseMetrics, measurementOptions, metricLabels, usesLoad, workoutMetric,
  maxTrainingDays, validPerformance, workoutMetrics, type Metric, type PerformanceGoal,
} from '../performance'
import { useFitness } from '../useFitness'
import { Button, Field, Pick } from '../ui'
import s from '../fitness.module.css'

type Props = {
  kind: 'Measurement' | 'Exercise' | 'Recurring'
  original?: PerformanceGoal
  close: () => void
  saved: () => void
}

function valueLabel(metric: Metric) {
  if (metric === 'INCREASE' || metric === 'DECREASE') return 'Target (cm)'
  if (usesLoad(metric)) return metricLabels[metric] + ' (kg)'
  if (metric === 'WORKOUTS') return 'Target workouts'
  if (metric === 'TRAINING_DAYS') return 'Target training days'
  if (metric === 'SPEED') return 'Minimum speed (km/h)'
  return distanceMetric(metric) ? 'Target distance (km)' : 'Target repetitions'
}

export function PerformanceEditor({ kind, original, close, saved }: Props) {
  const { data, save } = useFitness()
  const measures = kind === 'Measurement'
  const recurring = kind === 'Recurring'
  const [cadence, setCadence] = useState<Period>(original?.cadence ?? 'WEEK')
  const exercises = data.exercises.filter(x => !x.archived || x.id === original?.exerciseId)
  const [exerciseId, select] = useState(original?.exerciseId ?? '')
  const exercise = exercises.find(x => x.id === exerciseId)
  const [measurement, choose] = useState(original?.measurement ?? '')
  const [metric, setMetric] = useState<Metric>(original?.metric ?? (recurring ? 'WORKOUTS' : 'INCREASE'))
  const [value, setValue] = useState(String(original?.targetValue ?? ''))
  const [reps, setReps] = useState(String(original?.repetitions ?? 1))
  const [dates, setDates] = useState({ startDate: original?.startDate ?? today(), targetDate: original?.targetDate ?? '' })
  const seconds = original?.maxSeconds ?? (original && secondsTarget(original.metric) ? original.targetValue : 0)
  const [time, setTime] = useState(() => durationParts(seconds, metric === 'PACE'))
  const duration = durationSeconds(time)
  const timed = secondsTarget(metric) || metric === 'DISTANCE'
  const options = exercise ? exerciseMetrics(exercise, recurring) : []
  const allWorkouts = recurring && workoutMetric(metric)
  const track = allWorkouts ? metric : exerciseId
  const ready = measures ? !!measurement : allWorkouts || (!!exercise && options.includes(metric))
  const draft: PerformanceGoal = {
    id: original?.id ?? '',
    archived: original?.archived ?? false,
    startDate: dates.startDate,
    targetDate: dates.targetDate || null,
    measurement: measures ? measurement : null,
    exerciseId: measures || allWorkouts ? null : exerciseId,
    cadence: recurring ? cadence : null,
    metric,
    targetValue: secondsTarget(metric) ? duration : value ? Number(value) : NaN,
    repetitions: usesLoad(metric) ? Number(reps) : null,
    maxSeconds: metric === 'DISTANCE' && time.some(Boolean) ? duration : null,
  }
  const validTime = !timed || Number.isFinite(duration)
  function changeMetric(next: Metric) {
    setMetric(next)
    setValue('')
    setReps('1')
    setTime(durationParts(0, next === 'PACE'))
  }
  async function submit() {
    const goal = { ...draft, id: draft.id || crypto.randomUUID() }
    if (await save({ performanceGoals: upsert(data.performanceGoals, goal) })) saved()
  }
  return (
    <section className={s.panel}>
      {recurring && (
        <>
          <ChoiceButtons label="Repeat every" options={[['WEEK', 'Weekly'], ['MONTH', 'Monthly'], ['YEAR', 'Yearly']]}
            selected={cadence} onChange={setCadence} />
          <p>{cadence === 'WEEK' ? 'Weeks start on Monday.' : 'Uses calendar months or years.'} Only results from the start date count.</p>
        </>
      )}
      {measures ? (
        <>
          <Pick label="Body measurement" value={measurement} on={choose}
            options={measurementOptions(data.checks, original?.measurement)} />
          <ChoiceButtons label="Measurement direction" options={[['INCREASE', 'Increase'], ['DECREASE', 'Decrease']]}
            selected={metric} onChange={setMetric} />
        </>
      ) : (
        <>
          <Pick label={recurring ? 'Track' : 'Exercise'} value={track}
            options={[
              ...(recurring ? workoutMetrics.map(value => ({ value, label: metricLabels[value] })) : []),
              ...exercises.map(x => ({ value: x.id, label: [x.name, x.equipment, x.mode].filter(Boolean).join(' · ') })),
            ]}
            on={id => {
              if (id === track) return
              if (workoutMetric(id)) {
                select('')
                return changeMetric(id)
              }
              select(id)
              const x = exercises.find(item => item.id === id)
              if (x) changeMetric(exerciseMetrics(x, recurring)[0])
            }} />
          {!recurring && !exercises.length && <p>Add an exercise to your library first.</p>}
          {options.length > 1 && (
            <div className={s.goalTypes}>
              <ChoiceButtons label="Exercise result" selected={metric}
                options={options.map(m => [m, metricLabels[m]] as const)} onChange={m => { if (m !== metric) changeMetric(m) }} />
            </div>
          )}
          {recurring && <p>{allWorkouts ? workoutHints[metric]
            : 'Working sets add up across all finished workouts in the period.'}</p>}
          {!recurring && exercise && <p>One working set must meet all conditions in a finished workout.</p>}
        </>
      )}
      {(ready || measures) && !secondsTarget(metric) && (
        <div className={s.grid}>
          <Field label={valueLabel(metric)}
            type="number" value={value} on={setValue} />
          {usesLoad(metric) && <Field label="Minimum repetitions" type="number" value={reps} on={setReps} />}
        </div>
      )}
      {timed && (
        <>
          <strong>{metric === 'PACE' ? 'Maximum pace per km' : metric === 'DISTANCE' ? 'Maximum time (optional)'
            : recurring ? 'Total duration' : 'Minimum duration'}</strong>
          <DurationFields parts={time} change={setTime} />
        </>
      )}
      {ready && value && dates.startDate && (!dates.targetDate || dates.targetDate >= dates.startDate) && !validPerformance(draft) && !timed && !distanceMetric(metric) && (
        <p role="alert">{metric === 'TRAINING_DAYS' ? 'Enter a whole number from 1 to ' + maxTrainingDays[cadence] + '.'
          : 'Use positive targets and whole counts. Assistance can be zero.'}</p>
      )}
      <DynamicForm className={s.grid} entityName="PerformanceGoal" mode={original ? 'edit' : 'save'}
        values={dates} onChange={(key, v) => setDates({ ...dates, [key]: String(v ?? '') })} />
      {dates.targetDate && dates.targetDate < dates.startDate && <p role="alert">Choose a deadline on or after the start date.</p>}
      <div className={s.row}>
        <Button variant="primary" disabled={!ready || !validTime || !validPerformance(draft)} onClick={submit}>Save goal</Button>
        <Button onClick={close}>Cancel</Button>
      </div>
    </section>
  )
}

const workoutHints = {
  WORKOUTS: 'Each finished workout with a working set counts once, even on the same day.',
  TRAINING_DAYS: 'Each start date with a finished workout and a working set counts once. Three workouts on Monday count as one day.',
  WORKOUT_TIME: 'Finished workouts include breaks and count on their start date.',
}
