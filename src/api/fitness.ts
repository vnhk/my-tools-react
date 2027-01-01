import type { PerformanceGoal } from '../pages/cook-book/fitness/performance'
import { isAxiosError } from 'axios'
import client from './client'
import {
  exerciseRecord,
  readExercise,
  planRecord,
  readPlan,
  workoutRecord,
  readWorkout,
  checkRecord,
  readCheck,
  goalRecord,
  readGoal,
  type WorkoutRecord,
} from '../pages/cook-book/fitness/records'
import { hydrate, type Cache, type Operation, type Versions } from '../pages/cook-book/fitness/sync'

type Resource = Operation['resource']
type Version = { id: string; operationId: string }
type Page<T> = { content: T[]; totalPages: number }
const path = (resource: Resource) => '/cook-book/' + resource

async function list<T>(resource: Resource, versions: Versions) {
  const rows: T[] = []
  let page = 0
  let totalPages = 1
  while (page < totalPages) {
    const { data } = await client.get<Page<T & Version>>(path(resource), { params: { page, size: 50 } })
    for (const row of data.content) {
      versions[resource + '/' + row.id] = row.operationId
      rows.push(row)
    }
    totalPages = data.totalPages
    page++
  }
  return rows
}

async function library(versions: Versions) {
  const load = () => list<ReturnType<typeof exerciseRecord>>('exercises', versions)
  let rows = await load()
  if (!rows.length) {
    await client.post(path('exercises') + '/starters')
    rows = await load()
  }
  return rows.map(readExercise).sort((a, b) => a.name.localeCompare(b.name))
}

async function workouts(versions: Versions, previous?: Cache) {
  const all = async () => (await list<WorkoutRecord>('workouts', versions)).map(readWorkout)
  if (!previous || previous.queue.length) return all()
  const { data } = await client.get<Version[]>(path('workouts') + '/versions')
  const known = new Map(previous.data.sessions.map((w) => [w.id, w]))
  if (previous.data.draft) known.set(previous.data.draft.id, previous.data.draft)
  const changed = data.filter(
    (w) => previous.versions['workouts/' + w.id] !== w.operationId || !known.has(w.id),
  )
  if (changed.length > 10) return all()
  for (const row of data) versions['workouts/' + row.id] = row.operationId
  await Promise.all(
    changed.map(async ({ id }) => {
      const { data: row } = await client.get<WorkoutRecord & Version>(path('workouts') + '/' + id)
      versions['workouts/' + id] = row.operationId
      known.set(id, readWorkout(row))
    }),
  )
  return data.map(({ id }) => known.get(id)!)
}

export async function loadFitness(previous?: Cache): Promise<Cache> {
  const versions: Versions = {}
  const [exercises, plans, training, goals, checks, performanceGoals] = await Promise.all([
    library(versions),
    list<ReturnType<typeof planRecord>>('training-plans', versions),
    workouts(versions, previous),
    list<ReturnType<typeof goalRecord>>('health-goals', versions),
    list<ReturnType<typeof checkRecord>>('health-check-ins', versions),
    list<PerformanceGoal>('performance-goals', versions),
  ])
  const byId = new Map(exercises.map((x) => [x.id, x]))
  return hydrate({
    revision: (previous?.revision ?? -1) + 1,
    versions,
    data: {
      exercises,
      plans: plans.map((p) => readPlan(p, byId)),
      activePlan: plans.find((p) => p.active)?.id ?? '',
      sessions: training.filter((w) => w.ended),
      draft: training.find((w) => !w.ended) ?? null,
      checks: checks.map(readCheck),
      goals: goals.map(readGoal),
      performanceGoals,
    },
  })
}

function record(edit: Operation) {
  switch (edit.resource) {
    case 'exercises':
      return exerciseRecord(edit.value)
    case 'training-plans':
      return planRecord(edit.value, edit.active)
    case 'workouts':
      return edit.value && workoutRecord(edit.value)
    case 'health-goals':
      return edit.value && goalRecord(edit.value)
    case 'performance-goals':
      return edit.value
    case 'health-check-ins':
      return checkRecord(edit.value)
  }
}

export async function saveOperation(edit: Operation, versions: Versions) {
  const url = path(edit.resource)
  const previous = versions[edit.resource + '/' + edit.id]
  const headers = { 'X-Previous-Operation': previous }
  const value = record(edit)
  if (!value) {
    if (previous) {
      try {
        await client.delete(url + '/' + edit.id, { headers })
      } catch (error) {
        // A retry after a lost response may find an already deleted record.
        if (!isAxiosError(error) || error.response?.status !== 404) throw error
      }
    }
    return { operation: edit.operation, workout: undefined }
  }
  const body = { ...value, operationId: edit.operation }
  const { data } = previous
    ? await client.put<Version>(url + '/' + edit.id, body, { headers })
    : await client.post<Version>(url, body)
  if (data.id !== edit.id || data.operationId !== edit.operation) throw Error('Unexpected save receipt')
  return {
    operation: data.operationId,
    workout: edit.resource === 'workouts' ? readWorkout(data as Version & WorkoutRecord) : undefined,
  }
}
