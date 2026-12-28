import { getEntityConfig } from '../../../api/entityConfig'
import { DynamicForm } from '../../../components/ui/DynamicForm'
import { useState } from 'react'
import { exercise, Exercise, matches, modes, upsert } from './model'
import { useFitness } from './useFitness'
import { Field, Pick, Button } from './ui'
import s from './fitness.module.css'
export function Exercises({ choose }: { choose?: (x: Exercise) => void }) {
  const {
    data: { exercises },
    save,
  } = useFitness()
  const [draft, edit] = useState<Exercise>()
  const [q, search] = useState(''),
    [equipment, equip] = useState('All'),
    [muscle, filter] = useState('All'),
    [fav, star] = useState(false)
  const options = (values: string[]) => ['All', ...new Set(values.filter(Boolean))]
  const shown = exercises.filter((x) =>
    matches(x, q, equipment === 'All' ? '' : equipment, muscle === 'All' ? '' : muscle, fav),
  )
  const update = (x: Exercise) => save({ exercises: upsert(exercises, x) })
  if (draft)
    return (
      <section className={s.stack}>
        <h2>Exercise details</h2>
        <div className={s.stack}>
          {getEntityConfig('Exercise') ? (
            <DynamicForm
              entityName="Exercise"
              mode={exercises.some((x) => x.id === draft.id) ? 'edit' : 'save'}
              className={s.grid}
              values={{ ...draft, restSeconds: draft.rest }}
              onChange={(field, value) =>
                edit(
                  field === 'restSeconds' ? { ...draft, rest: Number(value) } : { ...draft, [field]: value },
                )
              }
            />
          ) : (
            // The workout shell can restart offline without the shared form configuration.
            <>
              {(
                [
                  ['name', 'Exercise name'],
                  ['equipment', 'Equipment'],
                  ['muscle', 'Primary muscle'],
                  ['secondary', 'Secondary muscle'],
                  ['instructions', 'Instructions'],
                  ['notes', 'Personal cues'],
                ] as const
              ).map(([k, label]) => (
                <Field key={k} label={label} value={draft[k]} on={(v) => edit({ ...draft, [k]: v })} />
              ))}
              <Field
                label="Rest (seconds)"
                type="number"
                value={draft.rest}
                on={(v) => edit({ ...draft, rest: +v })}
              />
            </>
          )}
          <Pick label="Tracking" options={modes} value={draft.mode} on={(mode) => edit({ ...draft, mode })} />
        </div>
        <div className={s.row}>
          <Button
            variant="primary"
            disabled={!draft.name.trim() || draft.rest < 0}
            onClick={async () => {
              if (await update(draft)) {
                edit(undefined)
                choose?.(draft)
              }
            }}
          >
            Save exercise
          </Button>
          <Button onClick={() => edit(undefined)}>Cancel</Button>
        </div>
      </section>
    )
  return (
    <section className={s.stack}>
      <div className={s.row}>
        <h2>Exercises</h2>
        <Button variant="primary" onClick={() => edit(exercise())}>
          New exercise
        </Button>
      </div>
      <Field label="Search exercises" value={q} on={search} />
      <div className={s.grid}>
        <Pick
          label="Equipment"
          value={equipment}
          options={options(exercises.map((x) => x.equipment))}
          on={equip}
        />
        <Pick
          label="Muscle"
          options={options(exercises.flatMap((x) => [x.muscle, x.secondary]))}
          value={muscle}
          on={filter}
        />
      </div>
      <Button aria-pressed={fav} onClick={() => star(!fav)}>
        ★ Favorites
      </Button>
      {!shown.length && 'No exercises match these filters.'}
      {shown.map((x) => (
        <article key={x.id} className={s.line}>
          <div>
            <strong>{x.name}</strong>
            <p>{[x.muscle, x.equipment, x.mode].filter(Boolean).join(' · ')}</p>
          </div>
          <div className={s.row}>
            {choose ? (
              <Button onClick={() => choose(x)}>Add {x.name}</Button>
            ) : (
              <>
                <Button
                  aria-label={'Favorite ' + x.name}
                  aria-pressed={x.favorite}
                  onClick={() => update({ ...x, favorite: !x.favorite })}
                >
                  ★
                </Button>
                <Button onClick={() => edit(x)}>Edit</Button>
                <Button onClick={() => edit({ ...x, id: crypto.randomUUID(), name: x.name + ' copy' })}>
                  Duplicate
                </Button>
                <Button onClick={() => update({ ...x, archived: true })}>Archive</Button>
              </>
            )}
          </div>
        </article>
      ))}
    </section>
  )
}
