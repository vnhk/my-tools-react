import { useEffect, useState } from 'react'
import { holdProgress } from './model'
import { Button } from './ui'
import s from './fitness.module.css'

export function HoldTimer({ target, buzz, onTime }: {
  target: number
  buzz: boolean
  onTime: (seconds: number) => void
}) {
  const [since, start] = useState<number | null>(null)
  const [progress, update] = useState<ReturnType<typeof holdProgress>>()
  const elapsed = progress?.seconds ?? 0
  const left = progress?.left ?? Math.ceil(target)
  useEffect(() => {
    if (since === null) return
    const id = setInterval(() => {
      const next = holdProgress(target, since)
      if (next.left !== left || next.seconds !== elapsed) update(next)
      if (next.seconds !== elapsed) onTime(next.seconds)
      if (next.left === 0) {
        clearInterval(id)
        start(null)
        if (buzz) navigator.vibrate?.(200)
      }
    }, 200)
    return () => clearInterval(id)
  }, [since, target, elapsed, left, buzz, onTime])

  return (
    <div className={s.row}>
      <strong className={s.clock} role="timer" aria-label="Time remaining">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
      </strong>
      <Button variant="primary" disabled={!left} onClick={() => {
        if (since !== null) {
          const paused = holdProgress(target, since)
          update(paused)
          onTime(paused.seconds)
          start(null)
        } else {
          onTime(elapsed)
          start(Date.now() - (progress?.ms ?? 0))
        }
      }}>
        {since !== null ? 'Pause timer' : !left ? 'Complete' : progress ? 'Resume timer' : 'Start timer'}
      </Button>
      <Button onClick={() => { start(null); update(undefined); onTime(0) }}>Reset timer</Button>
    </div>
  )
}
