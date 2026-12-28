import { initial, Journal, Snapshot, upsert } from './model'

export type Changes = Partial<Journal> & { deletedSessions?: string[] }
export type Operation = { operation: string; changes: Changes }
export type Cache = { data: Journal; revision: number; queue: Operation[] }

export function hydrate(snapshot: Snapshot & { queue?: Operation[] }): Cache {
  const data = { ...initial, ...snapshot.data }
  data.exercises = [
    ...data.exercises,
    ...initial.exercises.filter((x) => !data.exercises.some((v) => v.id === x.id)),
  ]
  return { data, revision: snapshot.revision, queue: snapshot.queue ?? [] }
}

function modified<T extends { id: string }>(before: T[], after: T[]) {
  const known = new Map(before.map((x) => [x.id, x]))
  return after.filter((x) => known.get(x.id) !== x)
}

export function changes(before: Journal, patch: Partial<Journal>): Changes {
  const delta: Changes = {}
  if (patch.draft !== undefined) delta.draft = patch.draft
  if (patch.activePlan !== undefined) delta.activePlan = patch.activePlan
  if (patch.plans) delta.plans = modified(before.plans, patch.plans)
  if (patch.goals) delta.goals = modified(before.goals, patch.goals)
  if (patch.exercises) delta.exercises = modified(before.exercises, patch.exercises)
  if (patch.checks) delta.checks = modified(before.checks, patch.checks)
  if (patch.sessions) {
    delta.sessions = modified(before.sessions, patch.sessions)
    const kept = new Set(patch.sessions.map((w) => w.id))
    delta.deletedSessions = before.sessions.filter((w) => !kept.has(w.id)).map((w) => w.id)
  }
  return delta
}

export function enqueue(cache: Cache, patch: Partial<Journal>): Cache {
  const delta = changes(cache.data, patch)
  const queue = cache.queue.slice()
  // The head may already have reached the server. Only collapse unsent edits.
  const tail = queue[queue.length - 1]?.changes
  if (queue.length > 1 && tail.draft && Object.keys(tail).length === 1 && delta.draft !== undefined)
    queue.pop()
  queue.push({ operation: crypto.randomUUID(), changes: delta })
  return { ...cache, data: { ...cache.data, ...patch }, queue }
}

export function acknowledge(cache: Cache, receipt: { operation: string; revision: number }): Cache {
  if (cache.queue[0]?.operation !== receipt.operation || receipt.revision !== cache.revision + 1)
    throw Error('Stale receipt')
  return { ...cache, revision: receipt.revision, queue: cache.queue.slice(1) }
}

export function rebase(remote: Snapshot, queue: Operation[]): Cache {
  const { data } = hydrate(remote)
  for (const { changes: c } of queue) {
    if (c.draft !== undefined) data.draft = c.draft
    if (c.activePlan !== undefined) data.activePlan = c.activePlan
    for (const x of c.exercises ?? []) data.exercises = upsert(data.exercises, x)
    for (const x of c.plans ?? []) data.plans = upsert(data.plans, x)
    for (const x of c.checks ?? []) data.checks = upsert(data.checks, x)
    for (const x of c.goals ?? []) data.goals = upsert(data.goals, x)
    for (const x of c.sessions ?? []) data.sessions = upsert(data.sessions, x)
    if (c.deletedSessions) data.sessions = data.sessions.filter((w) => !c.deletedSessions!.includes(w.id))
  }
  return { data, revision: remote.revision, queue }
}
