import { useEffect, useState } from 'react'
import { Result, speed } from './model'
import { Button, Field } from './ui'
import s from './fitness.module.css'
export function Cardio({ r, set }: { r: Result; set: (r: Result) => void }) {
  const [since, start] = useState(0)
  useEffect(() => {
    if (!since) return
    const id = setInterval(() => set({ ...r, seconds: Math.floor((Date.now() - since) / 1000) }), 250)
    return () => clearInterval(id)
  }, [since, r, set])
  return (
    <section className={s.stack}>
      <div className={s.row}>
        <Button
          onClick={() => {
            if (since) {
              start(0)
              set({ ...r, seconds: Math.round((Date.now() - since) / 1000) })
            } else start(Date.now() - r.seconds * 1000)
          }}
        >
          {since ? 'Pause timer' : r.seconds ? 'Resume timer' : 'Start timer'}
        </Button>
        <Button
          onClick={() => {
            start(0)
            set({ ...r, seconds: 0 })
          }}
        >
          Reset timer
        </Button>
        <strong>{speed(r)}</strong>
      </div>
      <Field
        label="Distance (km)"
        type="number"
        value={r.km ?? ''}
        on={(v) => set({ ...r, km: v ? +v : undefined })}
      />
      <Field label="Route name" value={r.route || ''} on={(route) => set({ ...r, route })} />
    </section>
  )
}
