import {
  initial,
  type FitnessData,
  type Session,
  type Exercise,
  type Goal,
  type Check,
  type Plan,
  upsert,
  updateGoals,
} from './model'

type Edit =
  | { resource: 'exercises'; value: Exercise }
  | { resource: 'training-plans'; value: Plan; active: boolean }
  | { resource: 'health-goals'; value: Goal | null }
  | { resource: 'performance-goals'; value: FitnessData['performanceGoals'][number] | null }
  | { resource: 'health-check-ins'; value: Check }
  | { resource: 'workouts'; value: Session }
  | { resource: 'workouts'; value: null; discardDraft: boolean }

export type Operation = Edit & { operation: string; id: string; deactivates?: string }
export type Versions = Record<string, string>
export type Cache = { data: FitnessData; revision: number; queue: Operation[]; versions: Versions }
type Stored = { data: Partial<FitnessData>; revision: number; queue?: Operation[]; versions?: Versions }

export function hydrate(snapshot: Stored): Cache {
  return {
    data: { ...initial, ...snapshot.data },
    revision: snapshot.revision,
    queue: snapshot.queue ?? [],
    versions: snapshot.versions ?? {},
  }
}

function modified<T extends { id: string }>(before: T[], after?: T[]) {
  if (!after) return []
  const known = new Map(before.map((x) => [x.id, x]))
  return after.filter((x) => known.get(x.id) !== x)
}

function previousActive(data: FitnessData, edit: Edit) {
  if (edit.resource === 'training-plans' && edit.active && data.activePlan !== edit.value.id)
    return data.activePlan || undefined
  if (edit.resource === 'health-goals' && edit.value?.status === 'Active')
    return data.goals.find((g) => g.status === 'Active' && g.id !== edit.value?.id)?.id
}

export function enqueue(cache: Cache, patch: Partial<FitnessData>): Cache {
  const before = cache.data
  const data = { ...before, ...patch }
  const queue = cache.queue.slice()
  const push = (edit: Edit, id = edit.value!.id) => {
    // The head may already have reached the server. Only collapse unsent edits of this draft.
    const tail = queue[queue.length - 1]
    if (
      queue.length > 1 &&
      edit.resource === 'workouts' &&
      tail.resource === 'workouts' &&
      tail.id === id &&
      tail.value &&
      !tail.value.ended
    )
      queue.pop()
    queue.push({ ...edit, id, operation: crypto.randomUUID(), deactivates: previousActive(before, edit) })
  }
  for (const value of modified(before.exercises, patch.exercises)) push({ resource: 'exercises', value })
  const plans = modified(before.plans, patch.plans)
  if (before.activePlan !== data.activePlan) {
    const changed = data.plans.find((p) => p.id === (data.activePlan || before.activePlan))
    if (changed && !plans.includes(changed)) plans.push(changed)
  }
  for (const value of plans) push({ resource: 'training-plans', value, active: data.activePlan === value.id })
  for (const value of modified(before.checks, patch.checks)) push({ resource: 'health-check-ins', value })
  const goals = modified(before.goals, patch.goals)
  const active = goals.find((g) => g.status === 'Active')
  // Activating a goal also pauses the previous one in the same server transaction.
  for (const value of active ? [active] : goals) push({ resource: 'health-goals', value })
  for (const value of modified(before.performanceGoals, patch.performanceGoals))
    push({ resource: 'performance-goals', value })
  if (patch.performanceGoals)
    for (const { id } of before.performanceGoals)
      if (!patch.performanceGoals.some(g => g.id === id)) push({ resource: 'performance-goals', value: null }, id)
  if (patch.goals)
    for (const { id } of before.goals)
      if (!patch.goals.some(g => g.id === id)) push({ resource: 'health-goals', value: null }, id)
  if (patch.draft) push({ resource: 'workouts', value: patch.draft })
  if (patch.draft === null && before.draft && !patch.sessions?.some((w) => w.id === before.draft?.id))
    push({ resource: 'workouts', value: null, discardDraft: true }, before.draft.id)
  if (patch.sessions) {
    for (const value of modified(before.sessions, patch.sessions)) push({ resource: 'workouts', value })
    const kept = new Set(patch.sessions.map((w) => w.id))
    for (const { id } of before.sessions)
      if (!kept.has(id)) push({ resource: 'workouts', value: null, discardDraft: false }, id)
  }
  return { ...cache, data, queue }
}

export function acknowledge(cache: Cache, operation: string, workout?: Session): Cache {
  const head = cache.queue[0]
  if (head?.operation !== operation) throw Error('Stale receipt')
  const versions = { ...cache.versions }
  const key = head.resource + '/' + head.id
  if (head.value) versions[key] = operation
  else delete versions[key]
  if (head.deactivates) versions[head.resource + '/' + head.deactivates] = operation
  const queue = cache.queue.slice(1)
  let data = cache.data
  // The server supplies the historical exercise details. Never roll back edits made in flight.
  if (workout && !queue.some((e) => e.resource === 'workouts' && e.id === workout.id)) {
    if (workout.ended) data = { ...data, sessions: upsert(data.sessions, workout) }
    else if (data.draft?.id === workout.id) data = { ...data, draft: workout }
  }
  return { ...cache, data, versions, revision: cache.revision + 1, queue }
}

export function rebase(remote: Stored, pending: Operation[]): Cache {
  const cache = hydrate(remote)
  const { data } = cache
  const queue: Operation[] = []
  for (const edit of pending) {
    const { id } = edit
    queue.push({ ...edit, deactivates: previousActive(data, edit) })
    switch (edit.resource) {
      case 'exercises':
        data.exercises = upsert(data.exercises, edit.value)
        break
      case 'training-plans':
        data.plans = upsert(data.plans, edit.value)
        if (edit.active) data.activePlan = id
        else if (data.activePlan === id) data.activePlan = ''
        break
      case 'health-check-ins':
        data.checks = upsert(data.checks, edit.value)
        break
      case 'health-goals':
        data.goals = edit.value ? updateGoals(data.goals, edit.value) : data.goals.filter(g => g.id !== id)
        break
      case 'performance-goals':
        data.performanceGoals = edit.value
          ? upsert(data.performanceGoals, edit.value)
          : data.performanceGoals.filter(g => g.id !== id)
        break
      case 'workouts':
        if (!edit.value || !edit.value.ended) {
          if (
            (edit.value || ('discardDraft' in edit && edit.discardDraft)) &&
            data.sessions.some((w) => w.id === id)
          )
            throw Error('Workout already finished')
          if (edit.value && data.draft && data.draft.id !== id) throw Error('Another workout is in progress')
          if (edit.value) data.draft = edit.value
          else data.sessions = data.sessions.filter((w) => w.id !== id)
        } else data.sessions = upsert(data.sessions, edit.value)
        if (data.draft?.id === id && (!edit.value || edit.value.ended)) data.draft = null
        break
    }
  }
  return { ...cache, queue }
}
