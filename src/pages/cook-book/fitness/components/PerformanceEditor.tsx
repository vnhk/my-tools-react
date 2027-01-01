import { useState } from 'react'
import { DynamicForm } from '../../../../components/ui/DynamicForm'
import { ChoiceButtons } from '../../../../components/ui/ChoiceButtons'
import { today, upsert } from '../model'
import { exerciseMetrics, measurementOptions, metricLabels, usesLoad, validPerformance, type Metric, type PerformanceGoal } from '../performance'
import { useFitness } from '../useFitness'
import { Button, Field, Pick } from '../ui'
import s from '../fitness.module.css'

type Props = {
  kind: 'Measurement' | 'Exercise'
  original?: PerformanceGoal
  close: () => void
}

export function PerformanceEditor({ kind, original, close }: Props) {
  const { data, save } = useFitness()
  const measures = kind === 'Measurement'
  const exercises = data.exercises.filter(x => !x.archived || x.id === original?.exerciseId)
  const [exerciseId, select] = useState(original?.exerciseId ?? '')
  const exercise = exercises.find(x => x.id === exerciseId)
  const [measurement, choose] = useState(original?.measurement ?? '')
  const [metric, setMetric] = useState<Metric>(original?.metric ?? 'INCREASE')
  const [value, setValue] = useState(String(original?.targetValue ?? ''))
  const [reps, setReps] = useState(String(original?.repetitions ?? 1))
  const [dates, setDates] = useState({ startDate: original?.startDate ?? today(), targetDate: original?.targetDate ?? '' })
  const seconds = original?.maxSeconds ?? (original?.metric === 'DURATION' ? original.targetValue : 0)
  const [time, setTime] = useState([Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(n => n ? String(n) : ''))
  const duration = +time[0] * 3600 + +time[1] * 60 + +time[2]
  const timed = metric === 'DURATION' || metric === 'DISTANCE'
  const options = exercise ? exerciseMetrics(exercise) : []
  const ready = measures ? !!measurement : !!exercise && options.includes(metric)
  const draft: PerformanceGoal = {
    id: original?.id ?? '',
    archived: original?.archived ?? false,
    startDate: dates.startDate,
    targetDate: dates.targetDate || null,
    measurement: measures ? measurement : null,
    exerciseId: measures ? null : exerciseId,
    metric,
    targetValue: metric === 'DURATION' ? duration : value ? Number(value) : NaN,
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
    if (await save({ performanceGoals: upsert(data.performanceGoals, goal) })) close()
  }
  return (
    <section className={s.panel}>
      {measures ? (
        <>
          <Pick label="Body measurement" value={measurement} on={choose}
            options={measurementOptions(data.checks, original?.measurement)} />
          <ChoiceButtons label="Measurement direction" options={[['INCREASE', 'Increase'], ['DECREASE', 'Decrease']]}
            selected={metric} onChange={setMetric} />
        </>
      ) : (
        <>
          <Pick label="Exercise" value={exerciseId}
            options={exercises.map(x => ({ value: x.id, label: [x.name, x.equipment, x.mode].filter(Boolean).join(' · ') }))}
            on={id => {
              select(id)
              const x = exercises.find(item => item.id === id)
              if (x) changeMetric(exerciseMetrics(x)[0])
            }} />
          {!exercises.length && <p>Add an exercise to your library first.</p>}
          {options.length > 1 && <ChoiceButtons label="Exercise result" selected={metric}
            options={options.map(m => [m, metricLabels[m]] as const)} onChange={changeMetric} />}
          {exercise && <p>One working set must meet all conditions in a finished workout.</p>}
        </>
      )}
      {(ready || measures) && metric !== 'DURATION' && (
        <div className={s.grid}>
          <Field label={measures ? 'Target (cm)' : usesLoad(metric) ? metricLabels[metric] + ' (kg)' :
            metric === 'DISTANCE' ? 'Target distance (km)' : 'Target repetitions'}
            type="number" value={value} on={setValue} />
          {usesLoad(metric) && <Field label="Minimum repetitions" type="number" value={reps} on={setReps} />}
        </div>
      )}
      {timed && (
        <>
          <strong>{metric === 'DISTANCE' ? 'Maximum time (optional)' : 'Minimum duration'}</strong>
          <div className={s.timeParts}>
            {['Hours', 'Minutes', 'Seconds'].map((label, index) => (
              <Field key={label} label={label} type="number" step="1" value={time[index]}
                on={v => setTime(time.map((old, i) => index === i ? v : old))} />
            ))}
          </div>
          {!validTime && <p role="alert">Use whole hours and 0–59 for minutes and seconds.</p>}
        </>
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
