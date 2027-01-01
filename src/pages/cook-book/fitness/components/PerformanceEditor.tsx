import { useState } from 'react'
import { DynamicForm } from '../../../../components/ui/DynamicForm'
import { ChoiceButtons } from '../../../../components/ui/ChoiceButtons'
import { today, upsert } from '../model'
import type { Period } from '../goalPeriods'
import {
  distanceMetric, durationMetric, exerciseMetrics, measurementOptions, metricLabels, usesLoad,
  validPerformance, type Metric, type PerformanceGoal,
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
  const seconds = original?.maxSeconds ?? (original && durationMetric(original.metric) ? original.targetValue : 0)
  const [time, setTime] = useState([Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(n => n ? String(n) : ''))
  const duration = +time[0] * 3600 + +time[1] * 60 + +time[2]
  const timed = durationMetric(metric) || metric === 'DISTANCE'
  const options = exercise ? exerciseMetrics(exercise, recurring) : []
  const countWorkouts = recurring && metric === 'WORKOUTS'
  const ready = measures ? !!measurement : countWorkouts || (!!exercise && options.includes(metric))
  const draft: PerformanceGoal = {
    id: original?.id ?? '',
    archived: original?.archived ?? false,
    startDate: dates.startDate,
    targetDate: dates.targetDate || null,
    measurement: measures ? measurement : null,
    exerciseId: measures || countWorkouts ? null : exerciseId,
    cadence: recurring ? cadence : null,
    metric,
    targetValue: durationMetric(metric) ? duration : value ? Number(value) : NaN,
    repetitions: usesLoad(metric) ? Number(reps) : null,
    maxSeconds: metric === 'DISTANCE' && time.some(Boolean) ? duration : null,
  }
  const validTime = !timed || time.every((n, i) => Number.isInteger(+n) && +n >= 0 && (!i || +n < 60))
  function changeMetric(next: Metric) {
    setMetric(next)
    setValue('')
    setReps('1')
    setTime(['', '', ''])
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
          <Pick label={recurring ? 'Track' : 'Exercise'} value={countWorkouts ? 'all' : exerciseId}
            options={[
              ...(recurring ? [{ value: 'all', label: 'Completed workouts' }] : []),
              ...exercises.map(x => ({ value: x.id, label: [x.name, x.equipment, x.mode].filter(Boolean).join(' · ') })),
            ]}
            on={id => {
              if (id === exerciseId || (id === 'all' && countWorkouts)) return
              select(id === 'all' ? '' : id)
              if (id === 'all') return changeMetric('WORKOUTS')
              const x = exercises.find(item => item.id === id)
              if (x) changeMetric(exerciseMetrics(x, recurring)[0])
            }} />
          {!recurring && !exercises.length && <p>Add an exercise to your library first.</p>}
          {options.length > 1 && <ChoiceButtons label="Exercise result" selected={metric}
            options={options.map(m => [m, metricLabels[m]] as const)} onChange={m => { if (m !== metric) changeMetric(m) }} />}
          {recurring && <p>{countWorkouts ? 'Each finished workout with a working set counts once.'
            : 'Working sets add up across all finished workouts in the period.'}</p>}
          {!recurring && exercise && <p>One working set must meet all conditions in a finished workout.</p>}
        </>
      )}
      {(ready || measures) && !durationMetric(metric) && (
        <div className={s.grid}>
          <Field label={valueLabel(metric)}
            type="number" value={value} on={setValue} />
          {usesLoad(metric) && <Field label="Minimum repetitions" type="number" value={reps} on={setReps} />}
        </div>
      )}
      {timed && (
        <>
          <strong>{metric === 'DISTANCE' ? 'Maximum time (optional)' : recurring ? 'Total duration' : 'Minimum duration'}</strong>
          <div className={s.timeParts}>
            {['Hours', 'Minutes', 'Seconds'].map((label, index) => (
              <Field key={label} label={label} type="number" step="1" value={time[index]}
                on={v => setTime(time.map((old, i) => index === i ? v : old))} />
            ))}
          </div>
          {!validTime && <p role="alert">Use whole hours and 0–59 for minutes and seconds.</p>}
        </>
      )}
      {ready && value && dates.startDate && (!dates.targetDate || dates.targetDate >= dates.startDate) && !validPerformance(draft) && !durationMetric(metric) && !distanceMetric(metric) && (
        <p role="alert">Use positive targets and whole counts. Assistance can be zero.</p>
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
