import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'
import { dietApi, DietChartDataDto } from '../../../api/cookBook'
import { check, today, upsert, validCheck } from './model'
import { useJournal } from './useJournal'
import { Button, Field } from './ui'
import s from './fitness.module.css'
export function Health() {
  const [date, set] = useState(new URLSearchParams(location.search).get('date') || today())
  return (
    <div className={s.stack}>
      <h2>Daily check-in</h2>
      <Link to="/cook-book/goals">Weight goals</Link>
      <Field label="Check-in date" value={date} type="date" on={set} />
      {date && <Daily key={date} date={date} />}
    </div>
  )
}
function Daily({ date }: { date: string }) {
  const { data, save } = useJournal()
  const [c, set] = useState(data.checks.find((v) => v.id === date) ?? check(date))
  const [kg, weight] = useState(''),
    [msg, message] = useState('')
  useEffect(() => {
    let active = true
    dietApi
      .weights(date, date)
      .then((r) => {
        if (active) weight(String(r.data[0]?.kg ?? ''))
      })
      .catch(() => message('Unable to load weight'))
    return () => {
      active = false
    }
  }, [date])
  return (
    <section className={s.stack}>
      <div className={s.grid}>
        <Field label="Weight (kg)" type="number" value={kg} on={weight} />
        {(
          [
            ['sleep', 'Sleep (hours)'],
            ['energy', 'Energy (0–10)'],
            ['soreness', 'Soreness (0–10)'],
            ['waist', 'Waist (cm)'],
            ['notes', 'Daily notes'],
          ] as const
        ).map(([k, label]) => (
          <Field
            key={k}
            label={label}
            value={c[k]}
            type={k === 'notes' ? 'text' : 'number'}
            on={(v) => set({ ...c, [k]: v })}
          />
        ))}
      </div>
      {c.measurements.map((m, i) => (
        <div key={i} className={s.grid}>
          {(['name', 'cm'] as const).map((k) => (
            <Field
              key={k}
              label={k === 'cm' ? 'Centimeters' : 'Measurement'}
              type={k === 'cm' ? 'number' : 'text'}
              value={m[k]}
              on={(v) =>
                set({ ...c, measurements: c.measurements.map((x, j) => (j === i ? { ...x, [k]: v } : x)) })
              }
            />
          ))}
          <Button onClick={() => set({ ...c, measurements: c.measurements.filter((_, j) => i !== j) })}>
            Remove
          </Button>
        </div>
      ))}
      <div className={s.row}>
        <Button onClick={() => set({ ...c, measurements: [...c.measurements, { name: '', cm: '' }] })}>
          Add measurement
        </Button>
        <Button
          variant="primary"
          disabled={!validCheck(c) || (!!kg && +kg <= 0)}
          onClick={async () => {
            try {
              if (kg) await dietApi.weigh(date, +kg)
              if (await save({ checks: upsert(data.checks, c) })) message('Check-in saved')
            } catch {
              message('Could not save weight. Retry when connected.')
            }
          }}
        >
          Save check-in
        </Button>
        <Link to={'/cook-book/diet?date=' + date}>View Diet</Link>
      </div>
      <p role="status">{msg}</p>
    </section>
  )
}
export function Recovery({ chart }: { chart?: DietChartDataDto }) {
  const { data } = useJournal()
  const [shown, toggle] = useState(['sleep', 'energy', 'training'])
  const points = data.checks
    .map((c) => {
      const i = chart?.labels.indexOf(c.id) ?? -1
      return {
        ...c,
        training: data.sessions.filter((w) => w.date === c.id).length,
        calories: chart?.consumedKcal[i] ?? null,
        ...Object.fromEntries(c.measurements.map((m) => [m.name + ' (cm)', +m.cm])),
      }
    })
    .sort((a, b) => a.id.localeCompare(b.id))
  if (!points.length) return null
  return (
    <section className={s.stack}>
      <h3>Recovery trends</h3>
      <div className={s.row}>
        {[
          ...new Set([
            'sleep',
            'energy',
            'soreness',
            'waist',
            'training',
            'calories',
            ...data.checks.flatMap((c) => c.measurements.map((m) => m.name + ' (cm)')),
          ]),
        ].map((k) => (
          <Button
            key={k}
            aria-pressed={shown.includes(k)}
            onClick={() => toggle(shown.includes(k) ? shown.filter((v) => v !== k) : [...shown, k])}
          >
            {k}
          </Button>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={210}>
        <LineChart accessibilityLayer data={points}>
          <XAxis dataKey="id" />
          <YAxis />
          <YAxis hide yAxisId="kcal" />
          <Tooltip />
          {shown.map((key, i) => (
            <Line
              key={key}
              yAxisId={key === 'calories' ? 'kcal' : 0}
              dataKey={(p: Record<string, string>) =>
                p[key] == null || p[key] === '' ? null : Number(p[key])
              }
              name={key}
              stroke={'var(--color-' + ['primary', 'success', 'info', 'warning'][i % 4] + ')'}
              strokeDasharray={i % 2 ? '4 3' : undefined}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </section>
  )
}
