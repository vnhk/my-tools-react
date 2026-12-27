import { useState } from 'react'
import { Activity, progression, Result } from './model'
import { Button, Field } from './ui'
import s from './fitness.module.css'
export function Suggestion({
  a,
  prev,
  change,
}: {
  a: Activity
  prev: Result[]
  change: (v: Activity) => Promise<boolean>
}) {
  const next = progression(a, prev)
  const [value, set] = useState(String(next?.kg ?? 0))
  if (!next || a.decision || a.sets.length) return null
  return (
    <div className={s.panel}>
      <strong>{next.reason}</strong>
      <p>{next.sets}</p>
      <Field label="Suggested kg" value={value} type="number" on={set} />
      <div className={s.row}>
        <Button
          disabled={!value || +value < 0}
          onClick={() => change({ ...a, kg: +value, decision: 'accepted' })}
        >
          Use this session
        </Button>
        <Button onClick={() => change({ ...a, decision: 'dismissed' })}>Dismiss</Button>
      </div>
    </div>
  )
}
