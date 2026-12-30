import { ButtonLink } from '../../../components/ui/Button'
import { DynamicForm } from '../../../components/ui/DynamicForm'
import { recoverySeries } from './recovery'
import { useEffect, useState, useRef } from 'react'
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'
import { dietApi, DietChartDataDto } from '../../../api/cookBook'
import { check, today, upsert, validCheck } from './model'
import { useFitness } from './useFitness'
import { Button, Field } from './ui'
import s from './fitness.module.css'
export function Health() {
  const [date, set] = useState(new URLSearchParams(location.search).get('date') || today())
  return (
    <div className={s.stack}>
      <div className={s.heading}>
        <h1>Daily check-in</h1>
        <ButtonLink to="/cook-book/goals">Weight goals</ButtonLink>
      </div>
      <Field label="Check-in date" value={date} type="date" on={set} />
      {date && <Daily key={date} date={date} />}
    </div>
  )
}
function Daily({ date }: { date: string }) {
  const { data, save } = useFitness()
  const [c, set] = useState(data.checks.find((v) => v.date === date) ?? check(date))
  const dirty = useRef(false)
  const [kg, weight] = useState(''),
    [msg, message] = useState('')
  useEffect(() => {
    let active = true
    dietApi
      .weights(date, date)
      .then((r) => {
        if (active && !dirty.current) weight(String(r.data[0]?.kg ?? ''))
      })
      .catch(() => message('Unable to load weight'))
    return () => {
      active = false
    }
  }, [date])
  return (
    <section className={s.panel}>
      <div className={s.grid}>
        <Field
          label="Weight (kg)"
          type="number"
          value={kg}
          on={(v) => {
            dirty.current = true
            weight(v)
          }}
        />
      </div>
      <h3>Recovery</h3>
      <DynamicForm
        className={s.grid}
        entityName="HealthCheckIn"
        mode={data.checks.some((x) => x.id === c.id) ? 'edit' : 'save'}
        skip={['date']}
        values={{ ...c, sleepHours: c.sleep, waistCm: c.waist }}
        onChange={(field, value) =>
          set({
            ...c,
            [field === 'sleepHours' ? 'sleep' : field === 'waistCm' ? 'waist' : field]: String(value ?? ''),
          })
        }
      />
      <h3>Body measurements</h3>
      {c.measurements.map((m, i) => (
        <div key={m.id} className={s.grid}>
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
        <Button
          onClick={() =>
            set({ ...c, measurements: [...c.measurements, { id: crypto.randomUUID(), name: '', cm: '' }] })
          }
        >
          Add measurement
        </Button>
        <Button
          variant="primary"
          disabled={!validCheck(c) || (!!kg && +kg <= 0)}
          onClick={async () => {
            try {
              if (kg && dirty.current) await dietApi.weigh(date, +kg)
              if (await save({ checks: upsert(data.checks, c) })) message('Check-in saved')
            } catch {
              message('Could not save weight. Retry when connected.')
            }
          }}
        >
          Save check-in
        </Button>
        <ButtonLink to={'/cook-book/diet?date=' + date}>View Diet</ButtonLink>
      </div>
      <p role="status">{msg}</p>
    </section>
  )
}
export function Recovery({ chart, from, to }: { chart?: DietChartDataDto; from: string; to: string }) {
  const { data } = useFitness()
  const [shown, toggle] = useState(['sleep', 'energy', 'training'])
  const points = recoverySeries(data.checks, data.sessions, from, to, chart)
  if (!data.checks.length || !points.length) return null
  return (
    <section className={s.panel}>
      <h3>Recovery trends</h3>
      <div className={s.row}>
        {[
          ...new Set([
            'sleep',
            'energy',
            'soreness',
            'waist',
            'training',
            ...(chart ? ['calories'] : []),
            ...data.checks.flatMap((c) => c.measurements.map((m) => m.name + ' (cm)')),
          ]),
        ].map((k) => (
          <Button
            key={k}
            variant={shown.includes(k) ? "secondary" : "ghost"}
            aria-pressed={shown.includes(k)}
            onClick={() => toggle(shown.includes(k) ? shown.filter((v) => v !== k) : [...shown, k])}
          >
            {k}
          </Button>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={210}>
        <LineChart accessibilityLayer data={points}>
          <XAxis dataKey="date" />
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
