import { CardioProgress } from './components/CardioProgress'
import { durationText } from './duration'
import { TrainingTime } from './components/WorkoutTime'
import { ButtonLink } from '../../../components/ui/Button'
import { useState } from 'react'
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'
import { comparableExercises, history, plus, stats, timed, today, weighted } from './model'
import { useFitness } from './useFitness'
import { Field, Pick } from './ui'
import s from './fitness.module.css'
export function Progress() {
  const { data } = useFitness()
  const [from, setFrom] = useState(plus(today(), -90)),
    [to, setTo] = useState(today())
  const variants = comparableExercises(data)
  const [id, select] = useState(
      variants.find((v) => v.x.mode === 'Weight + reps')?.value ?? variants[0]?.value ?? '',
    ),
    [reps, count] = useState('10'),
    [kg, load] = useState('0')
  if (!variants.length) return <p>Add an exercise to start tracking progress.</p>
  const x = (variants.find((v) => v.value === id) ?? variants[0]).x
  const sessions = history(data.sessions, from, to, '', '')
  const { points, records, weekly, cardio } = stats(sessions, x, +reps, +kg)
  const unit = timed(x) ? 'seconds' : weighted(x) && x.mode !== 'Assisted kg' ? 'kg' : 'reps'
  return (
    <div className={s.stack}>
      <h1>Training progress</h1>
      <div className={s.grid}>
        <Field label="From" type="date" value={from} on={setFrom} />
        <Field label="To" type="date" value={to} on={setTo} />
        <Pick label="Exercise" options={variants} value={id} on={select} />
        {unit === 'kg' && <Field label="Record at reps" type="number" value={reps} on={count} />}
        {weighted(x) && (
          <Field
            label={x.mode === 'Assisted kg' ? 'Assistance (kg)' : 'Compare reps at kg'}
            type="number"
            value={kg}
            on={load}
          />
        )}
      </div>
      <TrainingTime sessions={sessions} />
      {x.mode === 'Cardio' && <CardioProgress points={cardio} />}
      <div className={s.split}>
        <section className={s.panel}>
          <h3>{x.name} · Personal records</h3>
          {!records.length && <p>No matching working sets. Try another range or load.</p>}
          {records.map((v) => (
            <ButtonLink key={v.anchor} to={'/cook-book/history?date=' + v.date + '#' + v.anchor}>
              {x.mode === 'Cardio' ? durationText(v.best) : v.best + ' ' + unit} · {v.date} · Set {v.set}
            </ButtonLink>
          ))}
          {!!records.length && (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart accessibilityLayer data={points.filter((v) => v.best >= 0)}>
                <XAxis dataKey="date" />
                <YAxis width={42} />
                <Tooltip formatter={x.mode === 'Cardio' ? value => [durationText(Number(value)), 'Longest effort'] : undefined} />
                <Line dataKey="best" name={'Best ' + unit} stroke="var(--color-primary)" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          )}
          {!timed(x) && points.map((v) => (
            <div key={v.id} className={s.line}>
              {v.date} {unit === 'kg' && <span>{v.volume.toFixed(1)} kg volume</span>}
              {!timed(x) && (
                <span>
                  {v.atLoad} reps {weighted(x) ? 'at selected load' : ''}
                </span>
              )}
            </div>
          ))}
          {unit === 'kg' && <p>Volume sums external kg × reps. Warm-ups, assisted and bodyweight-only sets are excluded.</p>}
        </section>
        <section className={s.panel}>
          <h3>Weekly working sets</h3>
          <p>All exercises by primary muscle, weeks starting Monday.</p>
          {weekly.map(([key, n]) => (
            <div className={s.line} key={key}>
              {key}
              <strong>{n} sets</strong>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
