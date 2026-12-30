import { circumferences, measurementName, readings, setReading } from './measurements'
import { ButtonLink } from '../../../components/ui/Button'
import { DynamicForm } from '../../../components/ui/DynamicForm'
import { recoverySeries } from './recovery'
import { useEffect, useState, useRef } from 'react'
import { Legend, LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'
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
  const [custom, addCustom] = useState<string[]>([])
  const fields = c.measurements.filter(m => !custom.includes(m.id))
  const extra = c.measurements.filter(m => custom.includes(m.id) || !circumferences.includes(measurementName(m.name)))
  const filled = { ...c, measurements: c.measurements.filter(m => m.cm !== '') }
  const duplicate = extra.some(m => m.cm && circumferences.includes(measurementName(m.name)))
  const input = (name: string) => {
    const field = fields.find(m => measurementName(m.name) === name)
    return (
      <Field key={name} type="number" label={name + ' (cm)'}
        value={field?.cm ?? (name === 'Waist' ? c.waist : '')}
        on={cm => set(setReading(c, name, cm))} />
    )
  }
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
        skip={['date', 'waistCm']}
        values={{ ...c, sleepHours: c.sleep }}
        onChange={(field, value) =>
          set({
            ...c,
            [field === 'sleepHours' ? 'sleep' : field]: String(value ?? ''),
          })
        }
      />
      <h3>Body measurements</h3>
      <p>Optional · Enter only what you measured today, in centimeters.</p>
      <div className={s.grid}>{circumferences.slice(0, 6).map(input)}</div>
      <details>
        <summary>More measurements ({circumferences.length - 6})</summary>
        <div className={s.grid}>{circumferences.slice(6).map(input)}</div>
      </details>
      {duplicate && <p role="alert">Use the existing field for this measurement.</p>}
      {extra.map(m => (
        <div key={m.id} className={s.grid}>
          {(['name', 'cm'] as const).map((k) => (
            <Field
              key={k}
              label={k === 'cm' ? 'Centimeters' : 'Measurement'}
              type={k === 'cm' ? 'number' : 'text'}
              value={m[k]}
              on={(v) =>
                set({ ...c, measurements: c.measurements.map(x => (x.id === m.id ? { ...x, [k]: v } : x)) })
              }
            />
          ))}
          <Button onClick={() => set({ ...c, measurements: c.measurements.filter(x => x.id !== m.id) })}>
            Remove
          </Button>
        </div>
      ))}
      <div className={s.row}>
        <Button
          onClick={() => {
            const id = crypto.randomUUID()
            addCustom([...custom, id])
            set({ ...c, measurements: [...c.measurements, { id, name: '', cm: '' }] })
          }}
        >
          Add measurement
        </Button>
        <Button
          variant="primary"
          disabled={duplicate || !validCheck(filled) || (!!kg && +kg <= 0)}
          onClick={async () => {
            try {
              if (kg && dirty.current) await dietApi.weigh(date, +kg)
              if (await save({ checks: upsert(data.checks, filled) })) message('Check-in saved')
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
            'training',
            ...(chart ? ['calories'] : []),
            ...data.checks.flatMap(c => Array.from(readings(c).keys(), name => name + ' (cm)')),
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
          <Legend />
          {shown.map((key, i) => (
            <Line
              key={key}
              yAxisId={key === 'calories' ? 'kcal' : 0}
              dataKey={(p: Record<string, string>) =>
                p[key] == null || p[key] === '' ? null : Number(p[key])
              }
              name={key}
              stroke={'var(--color-' + ['primary', 'success', 'info', 'warning'][i % 4] + ')'}
              strokeDasharray={[undefined, '5 3', '2 3', '8 3 2 3'][Math.floor(i / 4) % 4]}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </section>
  )
}
