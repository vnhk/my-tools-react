import { ChoiceButtons } from '../../../components/ui/ChoiceButtons'
import type { PerformanceGoal } from './performance'
import { PerformanceEditor } from './components/PerformanceEditor'
import { PerformanceCard } from './components/PerformanceCard'
import { WeightCard, WeightEditor } from './components/WeightGoals'
import { useState } from 'react'
import { useWeight } from './useWeight'
import { type Goal, today, updateGoals } from './model'
import { useFitness } from './useFitness'
import { Button } from './ui'
import s from './fitness.module.css'

const kinds = [['Weight', 'Weight'], ['Measurement', 'Measurement'], ['Exercise', 'Exercise'], ['Recurring', 'Recurring']] as const
const filters = [['All', 'All'], ['Active', 'Active'], ['Achieved', 'Achieved'], ['Archived', 'Archived']] as const

export function Goals() {
  const {
    data: { goals, performanceGoals },
    save,
  } = useFitness()
  const [editor, edit] = useState<{
    kind: typeof kinds[number][0]
    weight?: Goal
    original?: PerformanceGoal
  }>()
  const [filter, show] = useState<typeof filters[number][0]>('All')
  function close() {
    show('All')
    edit(undefined)
  }
  const { measurement, weights, error } = useWeight(editor ? '' : today())
  const apply = async (g: Goal) => {
    if (
      g.status === 'Active' &&
      goals.some((v) => v.status === 'Active' && v.id !== g.id) &&
      !confirm('Pause the current goal and activate this one?')
    )
      return
    if (await save({ goals: updateGoals(goals, g) })) close()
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
          : <PerformanceEditor key={kind} kind={kind} original={original} close={close} />}
      </div>
    )
  }
  return (
    <div className={s.stack}>
      <div className={s.heading}>
        <h1>Goals</h1>
        <Button variant="primary" onClick={() => edit({ kind: 'Weight' })}>
          New goal
        </Button>
      </div>
      <p>{measurement && 'Latest weight · ' + measurement.kg + ' kg · '}Track weight, measurements, exercise records and recurring targets.</p>
      <ChoiceButtons label="Goal status" options={filters} selected={filter} onChange={show} />
      <div className={s.goalCards}>
        {performanceGoals.map(v => (
          <PerformanceCard key={v.id} goal={v} edit={() => edit({ kind: v.cadence ? 'Recurring' : v.measurement ? 'Measurement' : 'Exercise', original: v })} filter={filter} />
        ))}
        {goals.map(v => (
          <WeightCard key={v.id} goal={v} filter={filter} weights={weights} error={error} apply={apply}
            open={weight => edit({ kind: 'Weight', weight })} />
        ))}
      </div>
    </div>
  )
}
