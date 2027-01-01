import { cardioRates, durationText, paceText } from './duration'
import {localDate as today} from '../../../utils/localDate'
export {today}

export const modes = ['Weight + reps', 'Reps', 'Added kg', 'Assisted kg', 'Duration', 'Cardio']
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
export type Exercise = ReturnType<typeof exercise> & { defaultSets?: number }
export const defaultSets = (x: Exercise) => x.defaultSets ?? (x.mode === 'Cardio' ? 1 : 3)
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
  exercises: [] as Exercise[],
  plans: [] as Plan[],
  activePlan: '',
  draft: null as Session | null,
  sessions: [] as Session[],
  checks: [] as Check[],
  goals: [] as Goal[],
  performanceGoals: [] as import('./performance').PerformanceGoal[],
}
export type FitnessData = typeof initial
export function upsert<T extends { id: string }>(list: T[], item: T) {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]
}
export function plus(date: string, n: number) {
  const d = new Date(date + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return today(d)
}
export function startOfWeek(date: string) {
  return plus(date, -((new Date(date + 'T12:00:00').getDay() + 6) % 7))
}
export function target(x: Exercise) {
  return {
    id: crypto.randomUUID() as string,
    x,
    increment: 0,
    limit: 'Hard',
    group: '',
    count: defaultSets(x),
    min: 8,
    max: 10,
    kg: 0,
    seconds: 60,
    rest: x.rest,
    notes: '',
  }
}
export type Target = ReturnType<typeof target>
export function day(name = 'Day A') {
  return { id: crypto.randomUUID() as string, name, items: [] as Target[] }
}
export type Day = ReturnType<typeof day>
export function plan() {
  return {
    id: crypto.randomUUID() as string,
    name: '',
    days: [day()],
    index: 0,
    date: today(),
    weekly: false,
    archived: false,
  }
}
export type Plan = ReturnType<typeof plan>
export function copyDay(d: Day) {
  return {
    ...d,
    id: crypto.randomUUID(),
    items: d.items.map((item) => ({ ...item, id: crypto.randomUUID() })),
  }
}
export function copyPlan(p: Plan) {
  return { ...p, id: crypto.randomUUID(), name: p.name + ' copy', days: p.days.map(copyDay) }
}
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
export const timed = (x: Exercise) => x.mode === 'Duration' || x.mode === 'Cardio'
export const weighted = (x: Exercise) => !timed(x) && x.mode !== 'Reps'
export const efforts = ['Easy', 'Just right', 'Hard', 'Failure']
export type Result = {
  km?: number
  route?: string
  kind?: string
  id: string
  kg: number
  reps: number
  seconds: number
  effort: string
}
export type SessionTarget = Omit<Target, 'notes' | 'group'>
export function activity(t: SessionTarget) {
  const { x, increment, limit, count, min, max, kg, seconds, rest } = t
  return { x, increment, limit, count, min, max, kg, seconds, rest, decision: '', id: crypto.randomUUID() as string, sets: [] as Result[], skipped: false }
}
export type Activity = ReturnType<typeof activity>
export function start(d: { name: string; items: SessionTarget[] }, planName = '', planId = '', date = today()) {
  return {
    id: crypto.randomUUID() as string,
    name: d.name,
    planName,
    planId,
    date,
    started: Date.now(),
    deadline: 0,
    lastSetId: '',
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

export function restSeconds(base: number, effort: string, kind?: string) {
  if (!base || kind === 'Warm-up') return base
  const step = Math.min(15, Math.floor(base / 2))
  switch (effort) {
    case 'Easy': return base - step
    case 'Hard': return base + step
    case 'Failure': return base + 2 * step
    default: return base
  }
}

export function restartSeconds(w: Session) {
  for (const item of w.items) {
    const last = item.sets.find(set => set.id === w.lastSetId)
    if (last) return restSeconds(item.rest, last.effort, last.kind)
  }
  return w.items[w.index]?.rest ?? 0
}

export function record(w: Session, r: Result) {
  const items = w.items.map((a, i) => (i === w.index ? { ...a, sets: upsert(a.sets, r) } : a))
  const a = items[w.index]
  if (w.items[w.index].sets.some((v) => v.id === r.id)) return { ...w, items }
  const rest = w.autoRest ? restSeconds(a.rest, r.effort, r.kind) : 0
  return {
    ...w,
    items,
    lastSetId: r.id,
    index: r.kind === 'Warm-up' ? w.index : nextExercise(items, w.index),
    deadline: rest ? Date.now() + rest * 1000 : 0,
  }
}
export const workingSets = (v: Activity) => v.sets.filter(set => set.kind !== 'Warm-up').length

function nextExercise(items: Activity[], index: number) {
  const a = items[index]
  const unfinished = (v: Activity) => !v.skipped && workingSets(v) < v.count
  if (unfinished(a)) return index
  const next = items.slice(index + 1).find(unfinished) ?? items.find(unfinished)
  return next ? items.indexOf(next) : index
}

export function changeTarget(w: Session, step: 1 | -1): Session {
  const a = w.items[w.index]
  const count = a.count + step
  if (count < Math.max(1, workingSets(a))) return w
  const items = upsert(w.items, { ...a, count })
  const index = count === workingSets(a) ? nextExercise(items, w.index) : w.index
  return { ...w, items, index }
}

export function previous(sessions: Session[], x: Exercise, date = today()) {
  return (
    sessions
      .filter((w) => w.ended > 0 && w.date <= date)
      .sort((a, b) => b.date.localeCompare(a.date) || b.ended - a.ended)
      .flatMap((w) => w.items)
      .find((v) => v.x.id === x.id && v.x.mode === x.mode && v.sets.length)?.sets ?? []
  )
}
export function resultText(x: Exercise, r: Result) {
  const rates = x.mode === 'Cardio' && cardioRates(r)
  return [
    r.kind && r.kind !== 'Working' ? r.kind : '',
    x.mode === 'Cardio' ? durationText(r.seconds) : timed(x) ? r.seconds + ' s' : (weighted(x) ? r.kg + ' kg × ' : '') + r.reps,
    r.route,
    r.km ? r.km + ' km' : '',
    rates && speed(r),
    rates && paceText(rates.pace),
    r.effort,
  ]
    .filter(Boolean)
    .join(' ')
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
export const workoutsOn = (sessions: Session[], date: string) =>
  sessions.filter(w => w.date === date && w.ended).sort((a, b) => a.started - b.started)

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
        (!planName || (w.planId || w.planName) === planName) &&
        (!exercise || w.items.some((a) => a.x.id === exercise)),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.started - a.started)
}
export function stats(sessions: Session[], x: Exercise, reps: number, kg: number) {
  const points: { date: string; volume: number; best: number; atLoad: number; id: string }[] = []
  const cardio: { date: string; started: number; speed: number; pace: number; km: number; seconds: number }[] = []
  const candidates: { id: string; date: string; set: number; best: number; anchor: string }[] = []
  const weekly = new Map<string, number>()
  for (const w of sessions) {
    let volume = 0,
      best = -1,
      atLoad = 0
    for (const a of w.items) {
      a.sets.forEach((r, i) => {
        if (r.kind === 'Warm-up') return
        const week = startOfWeek(w.date)
        const key = week + ' · ' + (a.x.muscle || 'Other')
        weekly.set(key, (weekly.get(key) || 0) + 1)
        if (a.x.id !== x.id || a.x.mode !== x.mode) return
        if (x.mode === 'Cardio' && w.ended && !a.skipped && r.km) {
          const rates = cardioRates(r)
          if (rates) cardio.push({ date: w.date, started: w.started, ...rates, km: r.km, seconds: r.seconds })
        }
        if (weighted(x) && x.mode !== 'Assisted kg') volume += r.kg * r.reps
        if (!weighted(x) || r.kg === kg) atLoad = Math.max(atLoad, r.reps)
        const result = timed(x)
          ? r.seconds
          : !weighted(x)
            ? r.reps
            : x.mode === 'Assisted kg'
              ? r.kg === kg
                ? r.reps
                : -1
              : r.reps === reps
                ? r.kg
                : -1
        if (result >= 0) {
          best = Math.max(best, result)
          candidates.push({
            id: w.id,
            date: w.date,
            best: result,
            set: i + 1,
            anchor: setAnchor(w.id, a.id, r.id),
          })
        }
      })
    }
    if (best >= 0 || volume || atLoad) points.push({ date: w.date, volume, best, atLoad, id: w.id })
  }
  const record = Math.max(-1, ...points.map((x) => x.best))
  return {
    points: points.reverse(),
    cardio: cardio.sort((a, b) => a.date.localeCompare(b.date) || a.started - b.started),
    records: candidates.filter((x) => x.best === record),
    weekly: Array.from(weekly),
  }
}
export function check(date: string) {
  return {
    id: crypto.randomUUID() as string,
    date,
    sleep: '',
    energy: '',
    soreness: '',
    waist: '',
    notes: '',
    measurements: [] as { id: string; name: string; cm: string }[],
  }
}
export type Check = ReturnType<typeof check>
export function hasCheckData(c: Check) {
  return c.measurements.length > 0 || [c.sleep, c.energy, c.soreness, c.waist, c.notes].some(v => v.trim() !== '')
}
export function validCheck(c: Check) {
  return (
    +c.sleep >= 0 &&
    +c.sleep <= 24 &&
    [c.energy, c.soreness].every((v) => v === '' || (+v >= 0 && +v <= 10)) &&
    (!c.waist || +c.waist > 0) &&
    c.measurements.every((m) => m.name.trim() && +m.cm > 0)
  )
}
export function progression(t: SessionTarget, results: Result[]) {
  if (
    !t.increment ||
    t.increment < 0 ||
    !efforts.includes(t.limit) ||
    !weighted(t.x) ||
    t.x.mode === 'Assisted kg'
  )
    return
  const sets = results.filter((r) => !r.kind || r.kind === 'Working')
  if (
    sets.length !== t.count ||
    sets.some((r) => r.kg !== sets[0].kg || r.reps <= 0 || !efforts.includes(r.effort))
  )
    return
  const remaining = sets.reduce((n, r) => n + Math.max(0, t.max - r.reps), 0)
  const hard = sets.some((r) => efforts.indexOf(r.effort) > efforts.indexOf(t.limit))
  const kg = sets[0].kg + (hard || remaining ? 0 : t.increment)
  return {
    kg,
    reason: hard
      ? 'Above effort limit'
      : remaining
        ? remaining + ' reps to reach target'
        : 'All working sets reached target',
    sets: sets.map((r) => r.reps + ' ' + r.effort).join(', '),
  }
}
export function speed(r: Result) {
  const rates = cardioRates(r)
  return rates ? rates.speed.toFixed(1) + ' km/h' : ''
}
export const directions = ['Lose weight', 'Gain weight', 'Maintain weight']
export function goal() {
  return {
    id: crypto.randomUUID() as string,
    direction: directions[0],
    start: today(),
    end: '',
    base: '',
    target: '',
    upper: '',
    status: 'Active',
  }
}
export type Goal = ReturnType<typeof goal>
export function validGoal(g: Goal) {
  return (
    !!g.start &&
    (!g.end || g.end >= g.start) &&
    +g.base > 0 &&
    +g.target > 0 &&
    (g.direction === directions[2]
      ? +g.upper >= +g.target
      : g.direction === directions[0]
        ? +g.target < +g.base
        : +g.target > +g.base)
  )
}
export function updateGoals(goals: Goal[], g: Goal) {
  return upsert(
    goals.map((x) => (g.status === 'Active' && x.status === 'Active' ? { ...x, status: 'Paused' } : x)),
    g,
  )
}
export function goalProgress(g: Goal, kg: number) {
  const target = +g.target
  if (g.direction === 'Maintain weight') {
    const distance = Math.max(0, target - kg, kg - Number(g.upper))
    return { remaining: distance, percent: null, reached: distance === 0 }
  }
  const fraction = (kg - Number(g.base)) / (target - Number(g.base))
  return {
    remaining: Math.max(0, (target - kg) * Math.sign(target - Number(g.base))),
    percent: Math.min(100, Math.max(0, Math.round(100 * fraction))),
    reached: fraction >= 1,
  }
}

export function setAnchor(session: string, activity: string, set: string) {
  return ['set', session, activity, set].join('-')
}

export function comparableExercises(data: FitnessData) {
  const versions = new Map<string, Exercise>()
  for (const x of [...data.exercises, ...data.sessions.flatMap((w) => w.items.map((a) => a.x))]) {
    const key = x.id + '|' + x.mode
    if (!versions.has(key)) versions.set(key, x)
  }
  return [...versions].map(([value, x]) => ({
    value,
    x,
    label: x.name + ' · ' + x.mode + ' · ' + x.equipment,
  }))
}

export function routes(sessions: Session[], exercise: Exercise) {
  const names = sessions
    .filter((w) => w.ended > 0)
    .flatMap((w) =>
      w.items
        .filter((a) => a.x.id === exercise.id && a.x.mode === exercise.mode)
        .flatMap((a) => a.sets.map((r) => r.route?.trim()).filter((r): r is string => !!r)),
    )
  return [...new Set(names)]
}

export function sessionForPlan(p: Plan, index = p.index, date = today()) {
  const d = p.days[index]
  return d?.items.length ? start(d, p.name, p.id, date) : null
}

export function undoSet(w: Session): Session {
  const owner = w.items.findIndex((a) => a.sets.some((r) => r.id === w.lastSetId))
  const index = owner < 0 ? w.index : owner
  const a = w.items[index]
  const sets = owner < 0 ? a.sets.slice(0, -1) : a.sets.filter((r) => r.id !== w.lastSetId)
  return { ...w, index, deadline: 0, lastSetId: '', items: upsert(w.items, { ...a, sets }) }
}

export function holdProgress(target: number, since: number, now = Date.now()) {
  const duration = target * 1000
  const ms = Math.min(duration, Math.max(0, now - since))
  const seconds = ms === duration ? target : Math.floor(ms / 1000)
  return { ms, seconds, left: Math.ceil((duration - ms) / 1000) }
}

export function removeEntry(w: Session, itemId: string, setId?: string): Session {
  const item = w.items.find(a => a.id === itemId)
  if (!item || (setId && !item.sets.some(r => r.id === setId))) return w
  const items = setId
    ? upsert(w.items, { ...item, sets: item.sets.filter(r => r.id !== setId) })
    : w.items.filter(a => a.id !== itemId)
  const current = items.findIndex(a => a.id === w.items[w.index]?.id)
  const index = current >= 0 ? current : Math.max(0, Math.min(w.index, items.length - 1))
  const removedLast = item.sets.some(r => r.id === w.lastSetId && (!setId || setId === r.id))
  return { ...w, items, index, ...(removedLast ? { lastSetId: '', deadline: 0 } : {}) }
}

export function toggleSkip(w: Session): Session {
  const current = w.items[w.index]
  const items = upsert(w.items, { ...current, skipped: !current.skipped })
  return { ...w, items, index: current.skipped ? w.index : nextExercise(items, w.index) }
}
