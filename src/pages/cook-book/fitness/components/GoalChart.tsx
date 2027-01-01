import { LineChart, Line, ReferenceLine, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'
import { videoTime } from '../../../../utils/mediaTime'
import type { Point } from '../performance'

type Props = { points: Point[]; target: number; upper?: number; format: (value: number) => string; withTime?: boolean }

export function GoalChart({ points, target, upper, format, withTime }: Props) {
  if (!points.length) return null
  return (
    <details>
      <summary>Progress history ({points.length})</summary>
      <ResponsiveContainer width="100%" height={190}>
        <LineChart data={points} margin={{ top: 16, right: 12, bottom: 4, left: 0 }}>
          <XAxis dataKey="date" minTickGap={24} fontSize={11} />
          <YAxis width={48} domain={['auto', 'auto']} fontSize={11} />
          <Tooltip formatter={(value, _, entry) => [format(Number(value)) +
            (withTime ? ' in ' + videoTime(entry.payload.seconds) : ''), 'Result']} />
          {[target, upper].map(v => v != null && <ReferenceLine key={v} y={v} ifOverflow="extendDomain"
            stroke="var(--color-success)" strokeDasharray="5 4" />)}
          <Line dataKey="value" stroke="var(--color-primary)" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </details>
  )
}
