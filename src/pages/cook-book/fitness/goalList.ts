import { goalProgress, today, type FitnessData } from './model'
import { evaluate, goalPoints, metricLabels, type PerformanceGoal } from './performance'

export const goalKinds = ['Weight', 'Measurement', 'Exercise', 'Recurring'] as const
export const goalStatuses = ['All', 'Active', 'Achieved', 'Archived'] as const
export type GoalKind = typeof goalKinds[number]
export type GoalStatus = typeof goalStatuses[number]
export type GoalFilters = { status: GoalStatus; category: string; query: string }
export const allGoals: GoalFilters = { status: 'All', category: 'All categories', query: '' }

function performanceKind(goal: PerformanceGoal) {
  if (goal.cadence) return 'Recurring'
  return goal.measurement ? 'Measurement' : 'Exercise'
}

export function goalRows(data: FitnessData, weights: { date: string; kg: number }[], day = today()) {
  const exercises = new Map(data.exercises.map(x => [x.id, x]))
  const weight = data.goals.map(goal => {
    const points = weights.filter(w => w.date >= goal.start && (!goal.end || w.date <= goal.end))
      .map(w => ({ date: w.date, value: w.kg }))
    const reached = points.find(p => goalProgress(goal, p.value).reached)
    const status = goal.status === 'Paused' ? 'Archived' : reached || goal.status === 'Completed' ? 'Achieved' : 'Active'
    return { kind: 'Weight', name: goal.direction, goal, status, points, reached } as const
  })
  const performance = data.performanceGoals.map(goal => {
    const points = goalPoints(goal, data, day)
    const progress = evaluate(goal, points)
    const exercise = goal.exerciseId ? exercises.get(goal.exerciseId) : undefined
    const name = goalName(goal, exercise?.name)
    const status = goal.archived ? 'Archived' : progress.achieved ? 'Achieved' : 'Active'
    return { kind: performanceKind(goal), name, goal, status, points, progress, exercise } as const
  })
  return [...weight, ...performance]
}

export type GoalRow = ReturnType<typeof goalRows>[number]

function goalName({ metric, measurement }: PerformanceGoal, exercise = 'Exercise') {
  if (metric === 'WORKOUTS') return 'Workout frequency'
  if (metric === 'WORKOUT_TIME' || metric === 'TRAINING_DAYS') return metricLabels[metric]
  if (metric === 'SPEED' || metric === 'PACE') return exercise + ' · ' + metricLabels[metric]
  return measurement || exercise
}

export function groupGoals(rows: GoalRow[], { status, category, query }: GoalFilters) {
  const search = query.trim().toLowerCase()
  const matching = rows.filter(row =>
    (status === 'All' || status === row.status) &&
    (category === allGoals.category || category === row.kind) &&
    row.name.toLowerCase().includes(search),
  )
  return goalKinds.map(kind => ({ kind, items: matching.filter(row => row.kind === kind) }))
    .filter(group => group.items.length > 0)
}
