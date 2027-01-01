import { useEffect, useState } from 'react'
import { mediaTime } from '../../../utils/mediaTime'
import { Session, remaining, restartSeconds } from './model'
import { Button } from './ui'
import s from './fitness.module.css'
export function Rest({ w, set }: { w: Session; set: (patch: Partial<Session>) => Promise<boolean> }) {
  const [now, tick] = useState(Date.now)
  const interval = restartSeconds(w)
  const n = remaining(w.deadline, Math.max(now, Date.now()))
  useEffect(() => {
    if (!w.deadline) return
    const id = setInterval(() => {
      tick(Date.now())
      if (!remaining(w.deadline)) {
        clearInterval(id)
        if (w.buzz) navigator.vibrate?.(200)
      }
    }, 500)
    return () => clearInterval(id)
  }, [w.deadline, w.buzz])
  return (
    <div className={s.row}>
      {w.deadline > 0 && (
        <>
          <strong role="timer">
            {n ? 'Rest ' + mediaTime(n) : 'Rest complete'}
          </strong>
          <Button onClick={() => set({ deadline: w.deadline - 15000 })}>−15 s</Button>
          <Button onClick={() => set({ deadline: Math.max(w.deadline, Date.now()) + 15000 })}>+15 s</Button>
          <Button onClick={() => set({ deadline: 0 })}>Skip rest</Button>
        </>
      )}
      <details>
        <summary>Rest controls</summary>
        <div className={s.row}>
          <Button
            variant={w.autoRest ? 'success' : 'secondary'}
            aria-pressed={w.autoRest}
            onClick={() => set({ autoRest: !w.autoRest })}
          >
            Auto-start
          </Button>
          <Button disabled={!interval} onClick={() => set({ deadline: Date.now() + interval * 1000 })}>
            Restart · {mediaTime(interval)}
          </Button>
          {'vibrate' in navigator && (
            <Button
              variant={w.buzz ? 'success' : 'secondary'}
              aria-pressed={w.buzz}
              onClick={() => set({ buzz: !w.buzz })}
            >
              Vibration
            </Button>
          )}
        </div>
      </details>
    </div>
  )
}
