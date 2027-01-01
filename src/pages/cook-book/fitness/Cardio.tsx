import { useFitness } from './useFitness'
import { useEffect, useState } from 'react'
import { Exercise, Result, routes } from './model'
import { cardioRates, durationParts, durationSeconds, durationText, paceText } from './duration'
import { DurationFields } from './components/DurationFields'
import { Button, Field, Pick } from './ui'
import s from './fitness.module.css'

export function Cardio({ r, set, exercise, live = false }: {
  exercise: Exercise
  r: Result
  set: (r: Result) => void
  live?: boolean
}) {
  const names = routes(useFitness().data.sessions, exercise)
  const [since, start] = useState(0)
  const [parts, change] = useState(() => durationParts(r.seconds))
  const rates = cardioRates(r)
  useEffect(() => {
    if (!since) return
    const id = setInterval(() => {
      const seconds = Math.floor((Date.now() - since) / 1000)
      if (seconds !== r.seconds) set({ ...r, seconds })
    }, 250)
    return () => clearInterval(id)
  }, [since, r, set])
  function stop(seconds: number) {
    start(0)
    change(durationParts(seconds))
    set({ ...r, seconds })
  }
  return (
    <section className={s.stack}>
      <div className={s.row}>
        <strong>Duration · {durationText(r.seconds)}</strong>
        {live && <>
          <Button disabled={!Number.isFinite(durationSeconds(parts))}
            onClick={() => since ? stop(Math.round((Date.now() - since) / 1000)) : start(Date.now() - r.seconds * 1000)}>
            {since ? 'Pause timer' : r.seconds ? 'Resume timer' : 'Start timer'}
          </Button>
          <Button onClick={() => stop(0)}>Reset timer</Button>
        </>}
      </div>
      {!since && <DurationFields parts={parts} change={next => {
        change(next)
        set({ ...r, seconds: durationSeconds(next) || 0 })
      }} />}
      <Field label="Distance (km)" type="number" value={r.km ?? ''}
        on={v => set({ ...r, km: v ? +v : undefined })} />
      {rates && <div className={s.line}>
        <strong>{rates.speed.toFixed(1)} km/h</strong>
        <strong>{paceText(rates.pace)}</strong>
      </div>}
      {live && !!names.length && (
        <Pick label="Repeat route" options={names} value={r.route || ''} on={route => set({ ...r, route })} />
      )}
      <Field label="Route name" value={r.route || ''} on={route => set({ ...r, route })} />
    </section>
  )
}
