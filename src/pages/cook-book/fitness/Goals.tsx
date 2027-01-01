import { ChoiceButtons } from '../../../components/ui/ChoiceButtons'
import { allGoals, goalKinds, goalRows, goalStatuses, groupGoals, type GoalKind } from './goalList'
import type { PerformanceGoal } from './performance'
import { PerformanceEditor } from './components/PerformanceEditor'
import { PerformanceCard } from './components/PerformanceCard'
import { WeightCard, WeightEditor } from './components/WeightGoals'
import { useMemo, useState } from 'react'
import { useWeight } from './useWeight'
import { type Goal, today, updateGoals } from './model'
import { useFitness } from './useFitness'
import { Button, Field, Pick } from './ui'
import s from './fitness.module.css'

const kinds = goalKinds.map(kind => [kind, kind] as const)
const statuses = goalStatuses.map(status => [status, status] as const)

export function Goals() {
  const { data, save } = useFitness()
  const { goals } = data
  const [editor, edit] = useState<{
    kind: GoalKind
    weight?: Goal
    original?: PerformanceGoal
  }>()
  const [filters, setFilters] = useState(allGoals)
  function close() {
    edit(undefined)
  }
  function saved() {
    if (editor && !editor.original && !goals.some(g => g.id === editor.weight?.id)) setFilters(allGoals)
    close()
  }
  const day = today()
  const { measurement, weights, error } = useWeight(editor ? '' : day)
  const rows = useMemo(() => goalRows(data, weights, day), [data, weights, day])
  const groups = groupGoals(rows, filters)
  const apply = async (g: Goal) => {
    if (
      g.status === 'Active' &&
      goals.some((v) => v.status === 'Active' && v.id !== g.id) &&
      !confirm('Pause the current goal and activate this one?')
    )
      return
    if (await save({ goals: updateGoals(goals, g) })) saved()
  }
  if (editor) {
    const { kind, weight, original } = editor
    const existing = !!original || goals.some(x => x.id === weight?.id)
    return (
      <div className={s.stack}>
        <h1>{existing ? 'Edit goal' : 'New goal'}</h1>
        {!existing && (
          <div className={s.goalTypes}>
            <ChoiceButtons label="Goal type" options={kinds} selected={kind} onChange={next => edit({ kind: next })} />
          </div>
        )}
        {kind === 'Weight'
          ? <WeightEditor initial={weight} existing={existing} apply={apply} close={close} />
          : <PerformanceEditor key={kind} kind={kind} original={original} close={close} saved={saved} />}
      </div>
    )
  }
  return (
    <div className={s.stack}>
      <div className={s.heading}>
        <h1>Goals</h1>
        <Button variant="primary" onClick={() => edit({ kind: goalKinds.find(k => k === filters.category) ?? 'Weight' })}>
          New goal
        </Button>
      </div>
      {measurement && <p>Latest weight · {measurement.kg} kg</p>}
      <div className={s.stack + ' ' + s.goalFilters}>
        <ChoiceButtons label="Goal status" options={statuses} selected={filters.status}
          onChange={status => setFilters({ ...filters, status })} />
        <div className={s.grid}>
          <Field label="Search goals" type="search" value={filters.query}
            on={query => setFilters({ ...filters, query })} />
          <Pick label="Category" value={filters.category} options={[allGoals.category, ...goalKinds]}
            on={category => setFilters({ ...filters, category })} />
        </div>
      </div>
      {!rows.length ? <p>Create your first goal to track progress.</p> : !groups.length && (
        <div className={s.row}>
          <p role="status">No goals match your filters.</p>
          <Button onClick={() => setFilters(allGoals)}>Clear filters</Button>
        </div>
      )}
      {groups.map(({ kind, items }) => (
        <section key={kind} className={s.stack}>
          <div className={s.row}>
            <h2>{kind}</h2>
            <span>{items.length}</span>
          </div>
          <div className={s.goalCards}>
            {items.map(row => row.kind === 'Weight' ? (
              <WeightCard key={row.goal.id} row={row} error={error} apply={apply}
                open={weight => edit({ kind: 'Weight', weight })} />
            ) : (
              <PerformanceCard key={row.goal.id} row={row}
                edit={() => edit({ kind: row.kind, original: row.goal })} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
