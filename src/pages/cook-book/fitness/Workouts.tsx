import { RemoveEntry } from './RemoveEntry'
import { HoldTimer } from './HoldTimer'
import { Cardio } from './Cardio'
import { Suggestion } from './Suggestion'
import { CreditPreview } from './DietTraining'
import { Summary } from './Summary'
import { WorkoutStart } from './WorkoutStart'
import { FaCheck, FaPlus, FaUndo } from 'react-icons/fa'
import { Rest } from './Rest'
import { useRef, useState, useLayoutEffect } from 'react'
import {
  activity,
  efforts,
  move,
  previous,
  record,
  Result,
  resultText,
  Session,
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
export function Workouts() {
  const { data, save } = useFitness()
  const { draft: w, sessions } = data
  const [picker, pick] = useState(''),
    [review, show] = useState(false)
  const [editing, edit] = useState<Result>()
  const log = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    log.current?.closest('.' + s.scroll)?.scrollTo({ top: 0 })
  }, [w?.index, editing?.id, picker, review])
  if (!w) return <WorkoutStart />
  const set = (patch: Partial<Session>) => save({ draft: { ...w, ...patch } })
  const a = w.items[w.index]
  const change = (v: typeof a) => set({ items: upsert(w.items, v) })
  if (review)
    return (
      <div className={s.stack}>
        <h1>Review workout</h1>
        <div className={s.panel}>
          <Summary w={w} />
        </div>
        <Field
          label="Active calories (optional)"
          type="number"
          value={w.kcal}
          on={(kcal) => {
            if (+kcal >= 0) set({ kcal })
          }}
        />
        <CreditPreview w={w} />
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
        <div className={s.heading}>
          <h1>{picker === 'replace' ? 'Replace exercise' : 'Add exercise'}</h1>
          <Button variant="ghost" onClick={() => (a ? pick('') : save({ draft: null }))}>
            Cancel
          </Button>
        </div>
        <Exercises
          choose={(x) => {
            const items = [...w.items]
            const index = picker === 'replace' ? w.index : items.length
            items[index] = activity(target(x))
            set({ items, index })
            pick('')
          }}
        />
      </>
    )
  const prev = previous(sessions, a.x, w.date)
  const working = a.sets.filter((r) => r.kind !== 'Warm-up')
  const previousSet = prev.filter((r) => r.kind !== 'Warm-up')[working.length]
  const suggestion = previousSet ?? working[working.length - 1]
  const remove = (next: Session) => {
    edit(undefined)
    return set(next)
  }
  const jump = (index: number) => {
    edit(undefined)
    set({ index })
  }
  return (
    <div className={s.stack + ' ' + s.live}>
      <div className={s.heading}>
        <strong>{w.name}</strong>
        <Button icon={<FaCheck />} onClick={() => show(true)}>
          Finish
        </Button>
      </div>
      <div className={s.split}>
        <section ref={log} className={s.log}>
          <div className={s.heading}>
            <h1>{a.x.name}</h1>
            <span className={s.count}>
              {working.length} / {a.count} sets
            </span>
          </div>
          <progress
            aria-label="Working sets completed"
            value={Math.min(working.length, a.count)}
            max={a.count}
          />
          <div className={s.comparison}>
            <div>
              <span>Target per set</span>
              <strong>
                {weighted(a.x) && a.kg > 0 ? a.kg + ' kg × ' : ''}
                {timed(a.x) ? a.seconds + ' s' : (a.min === a.max ? a.min : a.min + '–' + a.max) + ' reps'}
              </strong>
            </div>
            <div>
              <span>Last workout</span>
              <strong>
                {previousSet
                  ? resultText(a.x, previousSet)
                  : prev.length
                    ? resultText(a.x, prev[prev.length - 1])
                    : 'First session'}
              </strong>
            </div>
          </div>
          <Rest w={w} set={set} />
          {(a.x.instructions || a.x.notes || a.notes || prev.length > 1) && (
            <details>
              <summary>Exercise details</summary>
              <p>{[a.x.instructions, a.x.notes, a.notes].filter(Boolean).join(' ')}</p>
              {!!prev.length && <p>Previous sets · {prev.map((r) => resultText(a.x, r)).join(', ')}</p>}
            </details>
          )}
          <Suggestion key={a.id} a={a} prev={prev} change={change} />
          <SetEntry
            key={a.id + a.decision + ':' + (editing?.id ?? a.sets.length)}
            w={w}
            initial={
              editing ?? {
                id: crypto.randomUUID(),
                reps: suggestion?.reps ?? a.max,
                kg: a.decision === 'accepted' ? a.kg : (suggestion?.kg ?? a.kg),
                seconds: timed(a.x) ? 0 : (suggestion?.seconds ?? a.seconds),
                route: a.x.mode === 'Cardio' ? suggestion?.route : undefined,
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
          <div className={s.heading}>
            <h3>Recorded sets</h3>
            <Button
              variant="ghost"
              icon={<FaUndo />}
              disabled={!w.lastSetId && !a.sets.length}
              onClick={() => {
                edit(undefined)
                set(undoSet(w))
              }}
            >
              Undo last set
            </Button>
          </div>
          {!a.sets.length && <p>No sets yet for {a.x.name}.</p>}
          {a.sets.map((r, i) => (
            <div key={r.id} className={s.removable}>
              <Button onClick={() => edit(r)}>Edit {i + 1} · {resultText(a.x, r)}</Button>
              <RemoveEntry workout={w} item={a} index={i} apply={remove} />
            </div>
          ))}
          <div className={s.heading}>
            <h3>Exercises</h3>
            <Button
              icon={<FaPlus />}
              onClick={() => {
                edit(undefined)
                pick('add')
              }}
            >
              Add exercise
            </Button>
          </div>
          <div className={s.queue}>
            {w.items.map((v, i) => (
              <div key={v.id} className={s.removable}>
                <Button
                  aria-pressed={i === w.index}
                  variant={i === w.index ? 'secondary' : 'ghost'}
                  onClick={() => jump(i)}
                >
                  <span>
                    {i + 1}. {v.x.name}
                  </span>
                  <span>
                    {v.skipped
                      ? 'Skipped'
                      : v.sets.filter((r) => r.kind !== 'Warm-up').length + ' / ' + v.count}
                  </span>
                </Button>
                <RemoveEntry workout={w} item={v} apply={remove} />
              </div>
            ))}
          </div>
          <details className={s.settings}>
            <summary>More workout options</summary>
            <div className={s.stack}>
              <Field label="Superset group" value={a.group || ''} on={(group) => change({ ...a, group })} />
              <Field label="Exercise notes" value={a.notes} on={(notes) => change({ ...a, notes })} />
              <div className={s.row}>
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
                variant="danger"
                onClick={() => {
                  if (confirm('Discard workout?')) {
                    edit(undefined)
                    save({ draft: null })
                  }
                }}
              >
                Discard workout
              </Button>
            </div>
          </details>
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
    <div className={s.setForm}>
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
      {a.x.mode === 'Duration' && (
        <HoldTimer target={a.seconds} buzz={w.buzz} onTime={seconds => set({ ...r, seconds })} />
      )}
      {a.x.mode === 'Cardio' && <Cardio r={r} set={set} exercise={a.x} />}
      <p>{i >= 0 ? 'Tap an effort to update this set' : 'Tap an effort to save this set'}</p>
      <div className={s.effort}>
        {efforts.map((e) => (
          <Button
            key={e}
            variant={r.effort === e ? 'primary' : 'secondary'}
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
    </div>
  )
}
