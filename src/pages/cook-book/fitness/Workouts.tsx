import { Cardio } from './Cardio'
import { Suggestion } from './Suggestion'
import { CreditPreview } from './DietTraining'
import { today, sessionForPlan, setAnchor, scheduled } from './model'
import { Rest } from './Rest'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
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
  undoSet,
  weighted,
} from './model'
import { useFitness } from './useFitness'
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
          <div className={s.grid}>
            <div>
              <p>
                Target · {a.count} × {timed(a.x) ? a.seconds + ' s' : a.min + '–' + a.max + ' reps'}{' '}
                {weighted(a.x) ? a.kg + ' kg' : ''}
              </p>
              <p>
                Rest {a.rest}s · {a.notes}
              </p>
            </div>
            <div>
              {a.sets.length
                ? a.sets.map((r, i) => (
                    <p key={r.id} id={setAnchor(w.id, a.id, r.id)} tabIndex={-1}>
                      Set {i + 1} · {resultText(a.x, r)}
                    </p>
                  ))
                : 'No sets recorded'}
            </div>
          </div>
        </div>
      ))}
    </section>
  )
}
export function Workouts() {
  const { data, save } = useFitness()
  const { draft: w, sessions } = data
  const [params] = useSearchParams()
  const date = params.get('date') || today()
  const [picker, pick] = useState(''),
    [review, show] = useState(false)
  const [editing, edit] = useState<Result>()
  const p = data.plans.find((x) => x.id === data.activePlan)
  const last = [...sessions].sort((a, b) => b.ended - a.ended)[0]
  const selectedDay = p && (params.has('date') ? scheduled(p, date) : p.days[p.index])
  if (!w)
    return (
      <div className={s.stack}>
        <h2>Workouts</h2>
        <p>Choose your next session or build one as you train.</p>
        {p && selectedDay && (
          <Button
            variant="primary"
            onClick={() =>
              save({
                draft: sessionForPlan(p, p.days.indexOf(selectedDay), date),
                plans: !params.has('date') || p.date === date ? upsert(data.plans, advance(p)) : data.plans,
              })
            }
          >
            {selectedDay.items.length ? 'Start' : 'Rest'} {selectedDay.name} ·{' '}
            {params.has('date') ? date : p.date}
          </Button>
        )}
        <Button
          variant={p ? 'secondary' : 'primary'}
          onClick={() =>
            save({
              draft: start(day('Free workout'), '', '', date),
            })
          }
        >
          Start empty workout
        </Button>
        <div className={s.row}>
          <Link to="/cook-book/plans">Training plans</Link>
          <Link to={'/cook-book/diet?date=' + date}>Diet · {date}</Link>
        </div>
        {last && (
          <>
            <Summary w={last} />
            {last.date !== date && <Link to={'/cook-book/diet?date=' + last.date}>Diet · {last.date}</Link>}
            <Link to={'/cook-book/health?date=' + last.date}>Check in</Link>
            <Button onClick={() => save({ draft: start(last, last.planName, last.planId, date) })}>
              Repeat workout
            </Button>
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
        <Field
          label="Active calories (optional)"
          type="number"
          value={w.kcal}
          on={(kcal) => {
            if (+kcal >= 0) set({ kcal })
          }}
        />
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
  const prev = previous(sessions, a.x, w.date)
  const working = a.sets.filter((r) => r.kind !== 'Warm-up')
  const suggestion = prev.filter((r) => r.kind !== 'Warm-up')[working.length] ?? working[working.length - 1]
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
            disabled={!w.lastSetId && !a.sets.length}
            onClick={() => {
              edit(undefined)
              set(undoSet(w))
            }}
          >
            Undo last set
          </Button>
          <Field label="Superset group" value={a.group || ''} on={(group) => change({ ...a, group })} />
          <Field label="Exercise notes" value={a.notes} on={(notes) => change({ ...a, notes })} />
          <div className={s.row}>
            <Button
              onClick={() => {
                edit(undefined)
                pick('add')
              }}
            >
              Add exercise
            </Button>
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
      {timed(a.x) && <Cardio r={r} set={set} exercise={a.x} />}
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
