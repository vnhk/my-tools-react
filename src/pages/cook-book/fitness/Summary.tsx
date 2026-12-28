import { type Session, resultText, setAnchor } from './model'
import s from './fitness.module.css'
export function Summary({ w }: { w: Session }) {
  return (
    <div className={s.summary}>
      <div className={s.heading}>
        <strong>{w.name}</strong>
        <span>{Math.round(((w.ended || Date.now()) - w.started) / 60000)} min</span>
      </div>
      {w.items.map((a) => (
        <div key={a.id} className={s.summaryItem}>
          <div>
            <strong>{a.x.name}</strong>
            {a.notes && <p>{a.notes}</p>}
          </div>
          <div>
            {a.sets.length
              ? a.sets.map((r, i) => (
                  <p key={r.id} id={setAnchor(w.id, a.id, r.id)} tabIndex={-1}>
                    Set {i + 1} · {resultText(a.x, r)}
                  </p>
                ))
              : a.skipped
                ? 'Skipped'
                : 'No sets recorded'}
          </div>
        </div>
      ))}
    </div>
  )
}
