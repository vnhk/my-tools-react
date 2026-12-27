export const modes = ['Weight + reps', 'Reps', 'Added kg', 'Assisted kg', 'Duration']
export function exercise(
  name = '',
  muscle = '',
  equipment = '',
  mode = modes[0],
  id = crypto.randomUUID() as string,
) {
  return {
    id,
    name,
    muscle,
    equipment,
    mode,
    secondary: '',
    instructions: '',
    notes: '',
    rest: 90,
    favorite: false,
    archived: false,
  }
}
export type Exercise = ReturnType<typeof exercise>
export const starters = [
  exercise('Bench press', 'Chest', 'Barbell', modes[0], 'bench'),
  exercise('Squat', 'Legs', 'Barbell', modes[0], 'squat'),
  exercise('Deadlift', 'Back', 'Barbell', modes[0], 'deadlift'),
  exercise('Push-up', 'Chest', 'Bodyweight', 'Reps', 'push'),
  exercise('Pull-up', 'Back', 'Bar', 'Added kg', 'pull'),
  exercise('Plank', 'Core', 'Bodyweight', 'Duration', 'plank'),
]
export function matches(x: Exercise, q = '', equipment = '', muscle = '', favorites = false) {
  return (
    !x.archived &&
    x.name.toLowerCase().includes(q.trim().toLowerCase()) &&
    (!equipment || x.equipment === equipment) &&
    (!muscle || [x.muscle, x.secondary].includes(muscle)) &&
    (!favorites || x.favorite)
  )
}
export const initial = {
  exercises: starters,
  plans: [] as Plan[],
  activePlan: '',
  draft: null as Session | null,
  sessions: [] as Session[],
}
export type Journal = typeof initial
export function upsert<T extends { id: string }>(list: T[], item: T) {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]
}
export const today = (date = new Date()) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export function plus(date: string, n: number) {
  const d = new Date(date + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return today(d)
}
export function target(x: Exercise) {
  return { x, count: 3, min: 8, max: 10, kg: 0, seconds: 60, rest: x.rest, notes: '' }
}
export type Target = ReturnType<typeof target>
export function day(name = 'Day A') {
  return { name, items: [] as Target[] }
}
export type Day = ReturnType<typeof day>
export function plan() {
  return {
    id: crypto.randomUUID(),
    name: '',
    days: [day()],
    index: 0,
    date: today(),
    weekly: false,
    archived: false,
  }
}
export type Plan = ReturnType<typeof plan>
export function advance(p: Plan) {
  return {
    ...p,
    index: (p.index + 1) % p.days.length,
    date: plus(p.date, p.weekly && p.index === p.days.length - 1 ? 8 - p.days.length : 1),
  }
}
export function move<T>(items: T[], i: number, by: number) {
  const copy = [...items]
  copy.splice(i + by, 0, ...copy.splice(i, 1))
  return copy
}
export const timed = (x: Exercise) => x.mode === 'Duration'
export const weighted = (x: Exercise) => !timed(x) && x.mode !== 'Reps'
export type Snapshot = { data: Journal; revision: number }
export function reconcile(local: Snapshot, remote: Snapshot) {
  if (JSON.stringify(local.data) === JSON.stringify(remote.data)) return 'synced'
  return local.revision === remote.revision ? 'pending' : 'conflict'
}
export const efforts = ['Easy', 'Just right', 'Hard', 'Failure']
export type Result = { id: string; kg: number; reps: number; seconds: number; effort: string }
export function activity(t: Target) {
  return { ...t, id: crypto.randomUUID(), sets: [] as Result[], skipped: false }
}
export type Activity = ReturnType<typeof activity>
export function start(d: Day, planName = '') {
  return {
    id: crypto.randomUUID(),
    name: d.name,
    planName,
    date: today(),
    started: Date.now(),
    deadline: 0,
    autoRest: true,
    buzz: false,
    ended: 0,
    index: 0,
    items: d.items.map(activity),
    kcal: '',
    notes: '',
  }
}
export type Session = ReturnType<typeof start>
export function record(w: Session, r: Result) {
  const items = w.items.map((a, i) => (i === w.index ? { ...a, sets: upsert(a.sets, r) } : a))
  const a = items[w.index]
  const next = items.findIndex((v, i) => i > w.index && !v.skipped && v.sets.length < v.count)
  if (w.items[w.index].sets.some((v) => v.id === r.id)) return { ...w, items }
  return {
    ...w,
    items,
    deadline: w.autoRest && a.rest ? Date.now() + a.rest * 1000 : 0,
    index: a.sets.length >= a.count && next >= 0 ? next : w.index,
  }
}
export function previous(sessions: Session[], x: Exercise) {
  return (
    [...sessions]
      .sort((a, b) => b.ended - a.ended)
      .flatMap((w) => w.items)
      .find((v) => v.x.id === x.id && v.x.mode === x.mode && v.sets.length)?.sets ?? []
  )
}
export function resultText(x: Exercise, r: Result) {
  return [timed(x) ? r.seconds + ' s' : (weighted(x) ? r.kg + ' kg × ' : '') + r.reps, r.effort].join(' ')
}
export const remaining = (deadline: number, now = Date.now()) =>
  Math.max(0, Math.ceil((deadline - now) / 1000))
export function activityCredit(
  manual: number | null,
  source: string | undefined,
  workouts: number,
  pct: number | null,
) {
  const selected =
    manual == null || source === 'Workouts' ? workouts : source === 'Separate' ? manual + workouts : manual
  return (selected * (pct ?? 100)) / 100
}
export const burned = (sessions: Session[], date: string) =>
  sessions.filter((w) => w.date === date && w.ended).reduce((sum, w) => sum + Number(w.kcal), 0)
export function scheduled(p: Plan, date: string) {
  const delta = Math.round((Date.parse(date) - Date.parse(p.date)) / 86400000)
  const size = p.weekly ? 7 : p.days.length
  const position = (((delta + p.index) % size) + size) % size
  return p.days[position]
}
export function history(sessions: Session[], from: string, to: string, exercise: string, planName: string) {
  return sessions
    .filter(
      (w) =>
        w.date >= from &&
        w.date <= to &&
        (!planName || w.planName === planName) &&
        (!exercise || w.items.some((a) => a.x.id === exercise)),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.started - a.started)
}
