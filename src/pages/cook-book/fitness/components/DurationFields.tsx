import { durationSeconds } from '../duration'
import { Field } from '../ui'
import s from '../fitness.module.css'

export function DurationFields({ parts, change }: { parts: string[]; change: (next: string[]) => void }) {
  return (
    <>
      <div className={s.timeParts}>
        {['Hours', 'Minutes', 'Seconds'].slice(-parts.length).map((label, index) => (
          <Field key={label} label={label} type="number" step="1" value={parts[index]}
            on={v => change(parts.map((old, i) => index === i ? v : old))} />
        ))}
      </div>
      {!Number.isFinite(durationSeconds(parts)) && <p role="alert">{parts.length === 2
        ? 'Use whole minutes and 0–59 for seconds.' : 'Use whole hours and 0–59 for minutes and seconds.'}</p>}
    </>
  )
}
