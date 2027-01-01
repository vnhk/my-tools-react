import { useState } from 'react'
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'
import { ChoiceButtons } from '../../../../components/ui/ChoiceButtons'
import { mediaTime } from '../../../../utils/mediaTime'
import { durationText, paceText } from '../duration'
import { clock } from '../workoutTime'
import type { stats } from '../model'
import s from '../fitness.module.css'

export function CardioProgress({ points }: { points: ReturnType<typeof stats>['cardio'] }) {
  const [metric, select] = useState<'speed' | 'pace'>('speed')
  const pace = metric === 'pace'
  const format = (n: number) => pace ? paceText(n) : n.toFixed(1) + ' km/h'
  return (
    <section className={s.panel} aria-label="Cardio progress">
      <div className={s.heading}>
        <h3>{pace ? 'Pace · min/km' : 'Average speed · km/h'}</h3>
        <ChoiceButtons label="Cardio metric" selected={metric} onChange={select}
          options={[['speed', 'Speed'], ['pace', 'Pace']]} />
      </div>
      {!points.length ? <p>Record distance and time in the same set to see your progress.</p> : <>
        <p>Each point is one recorded effort. {pace ? 'Lower is faster.' : 'Higher is faster.'}</p>
        <ResponsiveContainer width="100%" height={210}>
          <LineChart accessibilityLayer data={points} margin={{ right: 12, top: 8 }}>
            <XAxis dataKey="date" minTickGap={18} fontSize={11} />
            <YAxis width={48} fontSize={11} domain={['auto', 'auto']}
              tickFormatter={v => pace ? mediaTime(Math.round(v)) : Number(v.toFixed(2)).toString()} />
            <Tooltip labelFormatter={(date, entries) => entries.length ? date + ' · ' + clock(entries[0].payload.started) : date}
              formatter={(value, _, entry) => [format(Number(value)),
              entry.payload.km + ' km · ' + durationText(entry.payload.seconds)]} />
            <Line dataKey={metric} stroke="var(--color-primary)" strokeWidth={3} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </>}
    </section>
  )
}
