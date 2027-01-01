import { LineChart, Line, ReferenceLine, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'
import { videoTime } from '../../../../utils/mediaTime'
import s from '../fitness.module.css'
import type { Point } from '../performance'

type Props = {
  points: Point[]
  target: number
  upper?: number
  format: (value: number) => string
  tickFormatter?: (value: number) => string
  withTime?: boolean
}

export function GoalChart({ points, target, upper, format, withTime, tickFormatter }: Props) {
  if (!points.length) return null
  return (
    <details>
      <summary>Progress history ({points.length})</summary>
      <ResponsiveContainer width="100%" height={190}>
        <LineChart data={points} margin={{ top: 16, right: 12, bottom: 4, left: 0 }}>
          <XAxis dataKey="date" minTickGap={24} fontSize={11} />
          <YAxis width={tickFormatter ? 72 : 48} tickFormatter={tickFormatter} domain={['auto', 'auto']} fontSize={11} />
          <Tooltip formatter={(value, _, entry) => [format(Number(value)) +
            (withTime ? ' in ' + videoTime(entry.payload.seconds) : ''), 'Result']} />
          {[target, upper].map(v => v != null && <ReferenceLine key={v} y={v} ifOverflow="extendDomain"
            stroke="var(--color-success)" strokeDasharray="5 4" />)}
          <Line dataKey="value" stroke="var(--color-primary)" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
      {points[0].until && (
        <div className={s.periodList}>
          {points.slice().reverse().map(p => (
            <div key={p.date} className={s.line}>
              <span>{p.date} – {p.until}</span>
              <strong>{format(p.value)}</strong>
              {p.reached && <span>Reached {p.reached}</span>}
            </div>
          ))}
        </div>
      )}
    </details>
  )
}
