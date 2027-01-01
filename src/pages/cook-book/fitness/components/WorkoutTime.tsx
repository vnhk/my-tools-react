import { type WorkoutClock, elapsedSeconds, elapsedText, daysLater, trainingTime } from '../workoutTime'
import type { Session } from '../model'
import { Field } from '../ui'
import s from '../fitness.module.css'

export function WorkoutTime({ value, change, times }: {
  value: WorkoutClock
  change: (next: WorkoutClock) => void
  times: Pick<Session, 'started' | 'ended'> | null
}) {
  return (
    <section className={s.panel} aria-label="Workout time">
      <div className={s.heading}>
        <h3>Workout time</h3>
        {times && <strong>{elapsedText(elapsedSeconds(times))}</strong>}
      </div>
      <div className={s.grid}>
        <Field label="Start time" type="time" step="60" value={value.start} on={start => change({ ...value, start })} />
        <Field label="End time" type="time" step="60" value={value.end} on={end => change({ ...value, end })} />
      </div>
      {!times ? <p role="alert">Enter a valid start and end time.</p> :
        daysLater(times) > 0 && <p>Ends after midnight. Time counts toward the start date.</p>}
    </section>
  )
}

export function TrainingTime({ sessions }: { sessions: Session[] }) {
  const { total, average, longest } = trainingTime(sessions)
  if (!sessions.length) return null
  return (
    <section className={s.panel} aria-label="Workout time statistics">
      <h3>Training time · {sessions.length} {sessions.length === 1 ? 'workout' : 'workouts'}</h3>
      <div className={s.grid}>
        <div><p>Total time</p><strong>{elapsedText(total)}</strong></div>
        <div><p>Average workout</p><strong>{elapsedText(average)}</strong></div>
        <div><p>Longest workout</p><strong>{elapsedText(longest)}</strong></div>
      </div>
    </section>
  )
}
