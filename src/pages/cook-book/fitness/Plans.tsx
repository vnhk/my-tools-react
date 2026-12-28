import { DynamicForm } from '../../../components/ui/DynamicForm'
import { sessionForPlan, efforts, copyPlan, copyDay } from './model'
import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { advance, day, move, plan, Plan, target, Target, timed, upsert, weighted } from './model'
import { Exercises } from './Exercises'
import { useFitness } from './useFitness'
import { Button, Field, Pick } from './ui'
import s from './fitness.module.css'
export function Plans() {
  const navigate = useNavigate()
  const {
    data: { plans, activePlan, draft },
    save,
  } = useFitness()
  const [p, edit] = useState<Plan>(),
    [i, select] = useState(0)
  const [picker, pick] = useState(false)
  const update = (x: Plan) => save({ plans: upsert(plans, x) })
  if (!p)
    return (
      <div className={s.stack}>
        <div className={s.heading}>
          <h1>Training plans</h1>
          <Button
            variant="primary"
            onClick={() => {
              edit(plan())
              select(0)
            }}
          >
            New plan
          </Button>
        </div>
        {!plans.some((p) => !p.archived) && (
          <p>Create a plan to choose exercises, set targets and schedule rest days.</p>
        )}
        {draft && <p>Ready to train · {draft.name}</p>}
        {plans
          .filter((x) => !x.archived)
          .map((x) => (
            <section key={x.id} className={s.panel}>
              <h3>
                {x.name} {activePlan === x.id ? '· Active' : ''}
              </h3>
              <p>
                Next · {x.date} · {x.days[x.index].name}
              </p>
              <div className={s.row}>
                {x.days.map((d, j) => (
                  <Button
                    key={d.id}
                    disabled={!!draft}
                    onClick={async () => {
                      if (
                        (await save({
                          draft: sessionForPlan(x, j),
                          plans: j === x.index ? upsert(plans, advance(x)) : plans,
                        })) &&
                        d.items.length
                      )
                        navigate('/cook-book/workouts')
                    }}
                  >
                    {d.items.length ? 'Start ' : 'Rest · '}
                    {d.name}
                  </Button>
                ))}
              </div>
              <div className={s.row}>
                {activePlan !== x.id && <Button onClick={() => save({ activePlan: x.id })}>Activate</Button>}
                <Button
                  onClick={() => {
                    edit(x)
                    select(x.index)
                  }}
                >
                  Edit
                </Button>
                <details>
                  <summary>More options</summary>
                  <div className={s.row}>
                    <Button onClick={() => update(advance(x))}>Skip day</Button>
                    <Button onClick={() => update(copyPlan(x))}>Duplicate</Button>
                    <Button
                      onClick={() =>
                        save({
                          plans: upsert(plans, { ...x, archived: true }),
                          activePlan: activePlan === x.id ? '' : activePlan,
                        })
                      }
                    >
                      Archive
                    </Button>
                  </div>
                </details>
              </div>
            </section>
          ))}
      </div>
    )
  const d = p.days[i]
  const change = (patch: Partial<typeof d>) =>
    edit({ ...p, days: p.days.map((v, j) => (j === i ? { ...d, ...patch } : v)) })
  const items = (items: Target[]) => change({ items })
  const add = (copy = false) => {
    select(p.days.length)
    edit({
      ...p,
      days: [...p.days, copy ? { ...copyDay(d), name: d.name + ' copy' } : day('Day ' + (p.days.length + 1))],
    })
  }
  return (
    <div className={picker ? s.split + ' ' + s.picking : s.stack}>
      <section className={s.stack}>
        <h1>{plans.some((v) => v.id === p.id) ? 'Edit plan' : 'Create a plan'}</h1>
        <DynamicForm
          className={s.grid}
          entityName="TrainingPlan"
          mode={plans.some((x) => x.id === p.id) ? 'edit' : 'save'}
          values={{ name: p.name, nextDate: p.date }}
          onChange={(field, value) => edit({ ...p, [field === 'nextDate' ? 'date' : field]: value })}
        />
        <h3>Schedule</h3>
        <div className={s.row}>
          <Button aria-pressed={p.weekly} onClick={() => edit({ ...p, weekly: !p.weekly })}>
            {p.weekly ? 'Weekly' : 'Rotating'}
          </Button>
        </div>
        <div className={s.row}>
          {p.days.map((v, j) => (
            <Button
              key={v.id}
              variant={j === i ? 'primary' : 'secondary'}
              aria-pressed={j === i}
              onClick={() => select(j)}
            >
              {v.name}
            </Button>
          ))}
        </div>
        <details>
          <summary>Day options</summary>
          <div className={s.row}>
            <Button disabled={i === p.index} onClick={() => edit({ ...p, index: i })}>
              Make next
            </Button>
            <Button disabled={p.weekly && p.days.length >= 7} onClick={() => add()}>
              Add day
            </Button>
            <Button disabled={p.weekly && p.days.length >= 7} onClick={() => add(true)}>
              Copy day
            </Button>
            <Button
              disabled={p.days.length === 1}
              onClick={() => {
                edit({ ...p, index: 0, days: p.days.filter((_, j) => j !== i) })
                select(0)
              }}
            >
              Remove day
            </Button>
          </div>
        </details>
        <Field label="Day name" value={d.name} on={(name) => change({ name })} />
        {!d.items.length && <p>Leave empty for a rest day.</p>}
        {d.items.map((t, j) => {
          const set = (patch: Partial<Target>) =>
            items(d.items.map((v, k) => (k === j ? { ...v, ...patch } : v)))
          return (
            <div key={t.id} className={s.panel}>
              <div className={s.row}>
                <h3>{t.x.name}</h3>
                <Button disabled={!j} onClick={() => items(move(d.items, j, -1))}>
                  Move up
                </Button>
                <Button disabled={j === d.items.length - 1} onClick={() => items(move(d.items, j, 1))}>
                  Move down
                </Button>
                <Button onClick={() => items(d.items.filter((_, k) => k !== j))}>Remove</Button>
              </div>
              <div className={s.grid}>
                {(
                  [
                    ['count', 'Sets'],
                    ['min', 'Min reps'],
                    ['max', 'Max reps'],
                    ['kg', t.x.mode + ' (kg)'],
                    ['seconds', 'Seconds'],
                    ['rest', 'Rest (s)'],
                  ] as const
                ).map(([k, label]) => {
                  if (
                    (k === 'kg' && !weighted(t.x)) ||
                    (k === 'seconds' && !timed(t.x)) ||
                    (['min', 'max'].includes(k) && timed(t.x))
                  )
                    return null
                  return (
                    <Field key={k} label={label} type="number" value={t[k]} on={(v) => set({ [k]: +v })} />
                  )
                })}
                {weighted(t.x) && t.x.mode !== 'Assisted kg' && (
                  <>
                    <Field
                      label="Progression step (kg, 0 disables)"
                      value={t.increment ?? 0}
                      type="number"
                      on={(v) => set({ increment: Math.max(0, +v) })}
                    />
                    <Pick
                      label="Maximum effort"
                      options={efforts}
                      value={t.limit || 'Hard'}
                      on={(limit) => set({ limit })}
                    />
                  </>
                )}
                <Field label="Superset group" value={t.group || ''} on={(group) => set({ group })} />
                <Field label="Notes" value={t.notes} on={(notes) => set({ notes })} />
              </div>
            </div>
          )
        })}
        <div className={s.row}>
          <Button onClick={() => pick(!picker)}>{picker ? 'Close library' : 'Add exercise'}</Button>
          <Button
            variant="primary"
            disabled={
              !p.name.trim() ||
              !p.date ||
              (p.weekly && p.days.length > 7) ||
              p.days.some(
                (v) =>
                  !v.name.trim() ||
                  v.items.some(
                    (t) =>
                      !Number.isInteger(t.min) ||
                      !Number.isInteger(t.max) ||
                      t.min > t.max ||
                      t.min < 1 ||
                      t.count < 1 ||
                      !Number.isInteger(t.count) ||
                      t.rest < 0 ||
                      t.kg < 0 ||
                      t.seconds <= 0,
                  ),
              )
            }
            onClick={async () => {
              if (await save({ plans: upsert(plans, p), activePlan: activePlan || p.id })) {
                edit(undefined)
                pick(false)
              }
            }}
          >
            Save plan
          </Button>
          <Button
            onClick={() => {
              edit(undefined)
              pick(false)
            }}
          >
            Cancel
          </Button>
        </div>
      </section>
      {picker && (
        <aside className={s.picker}>
          <Button variant="ghost" onClick={() => pick(false)}>
            Back to plan
          </Button>
          <Exercises
            choose={(x) => {
              items([...d.items, target(x)])
              pick(false)
            }}
          />
        </aside>
      )}
    </div>
  )
}
