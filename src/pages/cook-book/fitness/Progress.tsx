import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'
import { history, plus, stats, timed, today, weighted } from './model'
import { useJournal } from './useJournal'
import { Field, Pick } from './ui'
import s from './fitness.module.css'
export function Progress() {
  const { data } = useJournal()
  const [from, setFrom] = useState(plus(today(), -90)),
    [to, setTo] = useState(today())
  const [id, select] = useState(data.exercises[0].id),
    [reps, count] = useState('10'),
    [kg, load] = useState('0')
  const x = data.exercises.find((v) => v.id === id) ?? data.exercises[0]
  const { points, records, weekly } = stats(history(data.sessions, from, to, '', ''), x, +reps, +kg)
  const unit = timed(x) ? 'seconds' : weighted(x) && x.mode !== 'Assisted kg' ? 'kg' : 'reps'
  return (
    <div className={s.stack}>
      <h2>Training progress</h2>
      <div className={s.grid}>
        <Field label="From" type="date" value={from} on={setFrom} />
        <Field label="To" type="date" value={to} on={setTo} />
        <Pick
          label="Exercise"
          options={data.exercises.map((v) => v.name)}
          value={x.name}
          on={(name) => select(data.exercises.find((v) => v.name === name)!.id)}
        />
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
      <div className={s.split}>
        <section className={s.stack}>
          <h3>{x.name} · Personal records</h3>
          {!records.length && <p>No matching working sets. Try another range or load.</p>}
          {records.map((v) => (
            <Link key={v.id} to={'/cook-book/history?date=' + v.date + '#' + v.id}>
              {v.best} {unit} · {v.date} · Set {v.set}
            </Link>
          ))}
          {!!records.length && (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart accessibilityLayer data={points.filter((v) => v.best >= 0)}>
                <XAxis dataKey="date" />
                <YAxis width={42} />
                <Tooltip />
                <Line dataKey="best" name={'Best ' + unit} stroke="var(--color-primary)" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          )}
          {points.map((v) => (
            <div key={v.id} className={s.line}>
              {v.date} {unit === 'kg' && <span>{v.volume.toFixed(1)} kg volume</span>}
              {!timed(x) && <span>{v.atLoad} reps at selected load</span>}
            </div>
          ))}
          <p>Volume sums external kg × reps. Warm-ups, assisted and bodyweight-only sets are excluded.</p>
        </section>
        <section className={s.stack}>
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
