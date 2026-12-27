import { Cardio } from './Cardio'
import { Suggestion } from './Suggestion'
import { CreditPreview } from './DietTraining'
import { today } from './model'
import { Rest } from './Rest'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  activity,
  advance,
  day,
  efforts,
  move,
  previous,
  record,
  Result,
  resultText,
  Session,
  start,
  target,
  timed,
  upsert,
  weighted,
} from './model'
import { useJournal } from './useJournal'
import { Exercises } from './Exercises'
import { Button, Field, Pick } from './ui'
import s from './fitness.module.css'
export function Summary({ w }: { w: Session }) {
  return (
    <section className={s.stack}>
      <h3>
        {w.name} · {Math.round(((w.ended || Date.now()) - w.started) / 60000)} min
      </h3>
      {w.items.map((a) => (
        <div key={a.id}>
          <strong>{a.x.name}</strong> · {a.skipped ? 'Skipped' : a.count + ' planned'}
          <p>{a.sets.map((r) => resultText(a.x, r)).join(' · ') || 'No sets recorded'}</p>
        </div>
      ))}
    </section>
  )
}
export function Workouts() {
  const { data, save } = useJournal()
  const { draft: w, sessions } = data
  const [picker, pick] = useState(''),
    [review, show] = useState(false)
  const [editing, edit] = useState<Result>()
  const p = data.plans.find((x) => x.id === data.activePlan)
  const last = sessions[sessions.length - 1]
  if (!w)
    return (
      <div className={s.stack}>
        <h2>Workouts</h2>
        <p>Choose your next session or build one as you train.</p>
        {p && (
          <Button
            variant="primary"
            onClick={() =>
              save({
                draft: p.days[p.index].items.length ? start(p.days[p.index], p.name) : null,
                plans: upsert(data.plans, advance(p)),
              })
            }
          >
            {p.days[p.index].items.length ? 'Start' : 'Rest'} {p.days[p.index].name} · {p.date}
          </Button>
        )}
        <Button
          variant={p ? 'secondary' : 'primary'}
          onClick={() =>
            save({
              draft: {
                ...start(day('Free workout')),
                date: new URLSearchParams(location.search).get('date') || today(),
              },
            })
          }
        >
          Start empty workout
        </Button>
        <Link to="/cook-book/plans">Training plans</Link>
        {last && (
          <>
            <Summary w={last} />
            <Link to={'/cook-book/health?date=' + last.date}>Check in</Link>
            <Button onClick={() => save({ draft: start(last) })}>Repeat workout</Button>
          </>
        )}
      </div>
    )
  const set = (patch: Partial<Session>) => save({ draft: { ...w, ...patch } })
  const a = w.items[w.index]
  const change = (v: typeof a) => set({ items: upsert(w.items, v) })
  if (review)
    return (
      <div className={s.stack}>
        <Summary w={w} />
        <CreditPreview w={w} />
        <Field label="Active calories (optional)" type="number" value={w.kcal} on={(kcal) => set({ kcal })} />
        <Field label="Workout notes" value={w.notes} on={(notes) => set({ notes })} />
        <Button
          variant="primary"
          disabled={+w.kcal < 0}
          onClick={async () => {
            if (await save({ draft: null, sessions: upsert(sessions, { ...w, ended: Date.now() }) }))
              show(false)
          }}
        >
          Confirm finish
        </Button>
        <Button onClick={() => show(false)}>Back to workout</Button>
      </div>
    )
  if (picker || !a)
    return (
      <>
        <Exercises
          choose={(x) => {
            const items = [...w.items]
            const index = picker === 'replace' ? w.index : items.length
            items[index] = activity(target(x))
            set({ items, index })
            pick('')
          }}
        />
        <Button onClick={() => (a ? pick('') : save({ draft: null }))}>Cancel</Button>
      </>
    )
  const prev = previous(sessions, a.x)
  const suggestion = prev[a.sets.length] ?? a.sets[a.sets.length - 1]
  const jump = (index: number) => {
    edit(undefined)
    set({ index })
  }
  return (
    <div className={s.stack + ' ' + s.live}>
      <div className={s.row}>
        <h2>{w.name}</h2>
        <Button onClick={() => show(true)}>Finish</Button>
      </div>
      <div className={s.strip}>
        {w.items.map((v, i) => (
          <Button key={v.id} aria-pressed={i === w.index} onClick={() => jump(i)}>
            {i + 1} · {v.x.name}
          </Button>
        ))}
      </div>
      <div className={s.split}>
        <section className={s.stack}>
          <h2>{a.x.name}</h2>
          <Rest w={w} set={set} />
          {(a.x.instructions || a.x.notes || a.notes) && (
            <p>
              {a.x.instructions} {a.x.notes} {a.notes}
            </p>
          )}
          <strong>
            Target · {a.count} × {timed(a.x) ? a.seconds + ' s' : a.min + '–' + a.max + ' reps'}{' '}
            {weighted(a.x) ? a.kg + ' kg' : ''}
          </strong>
          <p>Previous · {prev.map((r) => resultText(a.x, r)).join(' · ') || 'First session'}</p>
          <Suggestion key={a.id} a={a} prev={prev} change={change} />
          <SetEntry
            key={a.id + a.decision + ':' + (editing?.id ?? a.sets.length)}
            w={w}
            initial={
              editing ?? {
                id: crypto.randomUUID(),
                reps: suggestion?.reps ?? a.max,
                kg: a.decision === 'accepted' ? a.kg : (suggestion?.kg ?? a.kg),
                seconds: a.x.mode === 'Cardio' ? 0 : (suggestion?.seconds ?? a.seconds),
                route: suggestion?.route,
                effort: '',
              }
            }
            submit={(r) => {
              edit(undefined)
              return save({ draft: record(w, r) })
            }}
          />
          {editing && <Button onClick={() => edit(undefined)}>Cancel edit</Button>}
        </section>
        <section className={s.stack}>
          <h3>Recorded sets</h3>
          {a.sets.map((r, i) => (
            <Button key={r.id} onClick={() => edit(r)}>
              Edit {i + 1} · {resultText(a.x, r)}
            </Button>
          ))}
          <Button
            disabled={!a.sets.length}
            onClick={() => {
              edit(undefined)
              set({ deadline: 0, items: upsert(w.items, { ...a, sets: a.sets.slice(0, -1) }) })
            }}
          >
            Undo last set
          </Button>
          <Field label="Superset group" value={a.group || ''} on={(group) => change({ ...a, group })} />
          <Field label="Exercise notes" value={a.notes} on={(notes) => change({ ...a, notes })} />
          <div className={s.row}>
            <Button onClick={() => pick('add')}>Add exercise</Button>
            <Button disabled={!!a.sets.length} onClick={() => pick('replace')}>
              Replace
            </Button>
            <Button
              onClick={() => {
                edit(undefined)
                set({
                  items: upsert(w.items, { ...a, skipped: !a.skipped }),
                  index: (w.index + 1) % w.items.length,
                })
              }}
            >
              {a.skipped ? 'Restore' : 'Skip'}
            </Button>
            {[-1, 1].map((n) => (
              <Button
                key={n}
                disabled={!w.items[w.index + n]}
                onClick={() => set({ items: move(w.items, w.index, n), index: w.index + n })}
              >
                {n < 0 ? 'Earlier' : 'Later'}
              </Button>
            ))}
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              if (confirm('Discard workout?')) {
                edit(undefined)
                save({ draft: null })
              }
            }}
          >
            Discard workout
          </Button>
        </section>
      </div>
    </div>
  )
}
function SetEntry({
  w,
  initial,
  submit,
}: {
  w: Session
  initial: Result
  submit: (r: Result) => Promise<boolean>
}) {
  const [r, set] = useState(initial)
  const a = w.items[w.index]
  const i = a.sets.findIndex((v) => v.id === r.id)
  const invalid = timed(a.x)
    ? r.seconds <= 0 || (r.km ?? 0) < 0
    : r.kg < 0 || r.reps < 1 || !Number.isInteger(r.reps)
  return (
    <div className={s.stack}>
      <h3>{i >= 0 ? 'Edit set ' + (i + 1) : 'Set ' + (a.sets.length + 1)}</h3>
      <div className={s.entry}>
        {(['kg', 'reps', 'seconds'] as const).map(
          (k) =>
            (k === 'kg' ? weighted(a.x) : k === 'seconds' ? timed(a.x) : !timed(a.x)) && (
              <div key={k} className={s.step}>
                <Button
                  aria-label={'Decrease ' + k}
                  onClick={() => set({ ...r, [k]: Math.max(0, r[k] - 1) })}
                >
                  −
                </Button>
                <Field
                  label={
                    k === 'kg'
                      ? a.x.mode === 'Weight + reps'
                        ? 'Kg'
                        : a.x.mode
                      : k === 'reps'
                        ? 'Reps'
                        : 'Seconds'
                  }
                  type="number"
                  value={r[k]}
                  on={(v) => set({ ...r, [k]: +v })}
                />
                <Button aria-label={'Increase ' + k} onClick={() => set({ ...r, [k]: r[k] + 1 })}>
                  +
                </Button>
              </div>
            ),
        )}
      </div>
      {timed(a.x) && <Cardio r={r} set={set} />}
      <details>
        <summary>Set type and advanced effort</summary>
        <Pick
          label="Set type"
          value={r.kind || 'Working'}
          options={['Working', 'Warm-up', 'Drop']}
          on={(kind) => set({ ...r, kind })}
        />
        <Pick
          label="Effort rating"
          options={[
            'Unrated',
            ...efforts,
            ...Array.from({ length: 11 }, (_, n) => 'RIR ' + n),
            ...Array.from({ length: 10 }, (_, n) => 'RPE ' + (n + 1)),
          ]}
          value={r.effort || 'Unrated'}
          on={(effort) => set({ ...r, effort: effort === 'Unrated' ? '' : effort })}
        />
      </details>
      <div className={s.effort}>
        {efforts.map((e) => (
          <Button
            key={e}
            disabled={invalid}
            aria-pressed={r.effort === e}
            onClick={() => submit({ ...r, effort: e })}
          >
            {e}
          </Button>
        ))}
      </div>
      <Button className={s.saveSet} disabled={invalid} variant="primary" onClick={() => submit(r)}>
        {i >= 0 ? 'Save correction' : 'Save set'}
      </Button>
    </div>
  )
}
