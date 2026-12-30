import { useEffect, useState } from 'react'
import { holdTime } from './model'
import { Button } from './ui'
import s from './fitness.module.css'

export function HoldTimer({ target, buzz, onTime }: {
  target: number
  buzz: boolean
  onTime: (seconds: number) => void
}) {
  const [since, start] = useState(0)
  const [elapsed, update] = useState(0)
  const left = Math.max(0, target - elapsed)
  useEffect(() => {
    if (!since) return
    const id = setInterval(() => {
      const seconds = holdTime(target, since)
      if (seconds !== elapsed) {
        update(seconds)
        onTime(seconds)
      }
      if (seconds === target) {
        clearInterval(id)
        start(0)
        if (buzz) navigator.vibrate?.(200)
      }
    }, 200)
    return () => clearInterval(id)
  }, [since, target, elapsed, buzz, onTime])

  return (
    <div className={s.row}>
      <strong className={s.clock} role="timer" aria-label="Time remaining">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
      </strong>
      <Button variant="primary" disabled={!left} onClick={() => {
        if (since) {
          const performed = holdTime(target, since)
          update(performed)
          onTime(performed)
          start(0)
        } else {
          onTime(elapsed)
          start(Date.now() - elapsed * 1000)
        }
      }}>
        {since ? 'Pause timer' : !left ? 'Complete' : elapsed ? 'Resume timer' : 'Start timer'}
      </Button>
      <Button onClick={() => { start(0); update(0); onTime(0) }}>Reset timer</Button>
    </div>
  )
}
