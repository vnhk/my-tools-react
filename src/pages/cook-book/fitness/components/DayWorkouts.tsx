import { ButtonLink } from '../../../../components/ui/Button'
import type { Session } from '../model'
import { elapsedSeconds, elapsedText, trainingTime, workoutRange } from '../workoutTime'
import s from '../fitness.module.css'

export function DayWorkouts({ sessions, date }: { sessions: Session[]; date: string }) {
  const { total } = trainingTime(sessions)
  return (
    <section className={s.stack} aria-label="Completed workouts">
      <div className={s.heading}>
        <h3>{date}</h3>
        <strong>{sessions.length} {sessions.length === 1 ? 'workout' : 'workouts'} · {elapsedText(total)}</strong>
      </div>
      {sessions.map(w => {
        const names = w.items.filter(item => !item.skipped && item.sets.length).map(item => item.x.name)
        return (
          <ButtonLink key={w.id} className={s.sessionLink} to={'/cook-book/history?date=' + date + '#' + w.id}>
            <span className={s.heading}>
              <strong>{workoutRange(w)}</strong>
              <span>{elapsedText(elapsedSeconds(w))}</span>
            </span>
            <span>{names.join(' · ') || w.name}</span>
          </ButtonLink>
        )
      })}
    </section>
  )
}
