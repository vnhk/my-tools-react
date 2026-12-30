import { getEntityConfig } from '../../../api/entityConfig'
import { DynamicForm } from '../../../components/ui/DynamicForm'
import { useState } from 'react'
import { defaultSets, exercise, Exercise, matches, modes, upsert } from './model'
import { useFitness } from './useFitness'
import { Field, Pick, Button } from './ui'
import s from './fitness.module.css'
export function Exercises({ choose }: { choose?: (x: Exercise) => void }) {
  const {
    data: { exercises },
    save,
  } = useFitness()
  const [expanded, expand] = useState('')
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
          <Field label="Default sets" type="number" step="1" value={defaultSets(draft) || ''}
            on={v => edit({ ...draft, defaultSets: Number(v) })} />
          <Pick label="Tracking" options={modes} value={draft.mode} on={(mode) => edit({ ...draft, mode })} />
        </div>
        <div className={s.row}>
          <Button
            variant="primary"
            disabled={!draft.name.trim() || draft.rest < 0 || !Number.isInteger(defaultSets(draft)) ||
              defaultSets(draft) < 1 || defaultSets(draft) > 2147483647}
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
      <div className={s.heading}>
        {choose ? <h3>Exercise library</h3> : <h1>Exercises</h1>}
        <Button variant={choose ? 'secondary' : 'primary'} onClick={() => edit(exercise())}>
          New exercise
        </Button>
      </div>
      <Field label="Search exercises" value={q} on={search} />
      <details>
        <summary>Filters{fav || equipment !== 'All' || muscle !== 'All' ? ' applied' : ''}</summary>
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
          <Button variant={fav ? 'success' : 'secondary'} aria-pressed={fav} onClick={() => star(!fav)}>
            ★ Favorites
          </Button>
        </div>
      </details>
      <div>
        {!shown.length && 'No exercises match these filters.'}
        {shown.map((x) => (
          <article key={x.id} className={s.line}>
            <div className={s.exerciseName}>
              <strong>{x.name}</strong>
              <p>{[x.muscle, x.equipment, x.mode].filter(Boolean).join(' · ')}</p>
            </div>
            {choose ? (
              <Button aria-label={'Add ' + x.name} onClick={() => choose(x)}>
                Add
              </Button>
            ) : (
              <>
                <Button
                  variant={x.favorite ? 'success' : 'ghost'}
                  aria-label={'Favorite ' + x.name}
                  aria-pressed={x.favorite}
                  onClick={() => update({ ...x, favorite: !x.favorite })}
                >
                  {x.favorite ? '★' : '☆'}
                </Button>
                <Button
                  aria-label={'Options for ' + x.name}
                  aria-expanded={expanded === x.id}
                  onClick={() => expand(expanded === x.id ? '' : x.id)}
                >
                  •••
                </Button>
                {expanded === x.id && (
                  <div className={s.actions}>
                    <Button onClick={() => edit(x)}>Edit</Button>
                    <Button onClick={() => edit({ ...x, id: crypto.randomUUID(), name: x.name + ' copy' })}>
                      Duplicate
                    </Button>
                    <Button variant="ghost" onClick={() => update({ ...x, archived: true })}>
                      Archive
                    </Button>
                  </div>
                )}
              </>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}
