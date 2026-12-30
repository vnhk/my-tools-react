import {
  directions,
  efforts,
  modes,
  type Check,
  type Exercise,
  type Goal,
  type Plan,
  type Session,
  type SessionTarget,
} from './model'

const modeCodes = ['WEIGHT_REPS', 'REPS', 'ADDED_KG', 'ASSISTED_KG', 'DURATION', 'CARDIO']
const effortCodes = ['EASY', 'JUST_RIGHT', 'HARD', 'FAILURE']
const kindCodes = ['WORKING', 'WARM_UP', 'DROP']
const kinds = ['Working', 'Warm-up', 'Drop']
const goalCodes = ['LOSE', 'GAIN', 'MAINTAIN']
const numberOrNull = (v: string) => (v === '' ? null : Number(v))
const text = (value: unknown) => String(value ?? '')
const effortCode = (value: string) => effortCodes[efforts.indexOf(value)] ?? (value.replace(' ', '_') || null)
const effortLabel = (value: string | null) =>
  value ? (efforts[effortCodes.indexOf(value)] ?? value.replace('_', ' ')) : ''
const iso = (ms: number) => (ms ? new Date(ms).toISOString() : null)

export function exerciseRecord({ rest, ...exercise }: Exercise) {
  return { ...exercise, mode: modeCodes[modes.indexOf(exercise.mode)], restSeconds: rest }
}
export function readExercise({ restSeconds, ...x }: ReturnType<typeof exerciseRecord>): Exercise {
  return {
    id: x.id,
    name: x.name,
    muscle: x.muscle,
    secondary: x.secondary,
    equipment: x.equipment,
    instructions: x.instructions,
    notes: x.notes,
    favorite: x.favorite,
    archived: x.archived,
    rest: restSeconds,
    defaultSets: x.defaultSets ?? undefined,
    mode: modes[modeCodes.indexOf(x.mode)],
  }
}
function targetRecord(t: SessionTarget) {
  return {
    id: t.id,
    exerciseId: t.x.id,
    targetSets: t.count,
    minReps: t.min,
    maxReps: t.max,
    targetKg: t.kg,
    targetSeconds: t.seconds,
    restSeconds: t.rest,
    loadStep: t.increment,
    effortLimit: effortCode(t.limit),
  }
}
function readTarget(t: ReturnType<typeof targetRecord>, x: Exercise): SessionTarget {
  return {
    id: t.id,
    x,
    count: t.targetSets,
    min: t.minReps,
    max: t.maxReps,
    kg: t.targetKg,
    seconds: t.targetSeconds,
    rest: t.restSeconds,
    increment: t.loadStep,
    limit: effortLabel(t.effortLimit),
  }
}
export function planRecord(plan: Plan, active: boolean) {
  return {
    id: plan.id,
    name: plan.name,
    weekly: plan.weekly,
    archived: plan.archived,
    active,
    nextDate: plan.date,
    nextDay: plan.index,
    days: plan.days.map((d) => ({ id: d.id, name: d.name, items: d.items.map(t => ({ ...targetRecord(t), notes: t.notes, supersetGroup: t.group })) })),
  }
}
export function readPlan(p: ReturnType<typeof planRecord>, exercises: Map<string, Exercise>): Plan {
  return {
    id: p.id,
    name: p.name,
    weekly: p.weekly,
    archived: p.archived,
    date: p.nextDate,
    index: p.nextDay,
    days: p.days.map((d) => ({
      ...d,
      items: d.items.map((t) => {
        const exercise = exercises.get(t.exerciseId)
        if (!exercise) throw Error('Exercise missing from library')
        return { ...readTarget(t, exercise), notes: t.notes, group: t.supersetGroup }
      }),
    })),
  }
}
export function workoutRecord(session: Session) {
  return {
    id: session.id,
    name: session.name,
    planId: session.planId || null,
    date: session.date,
    startedAt: new Date(session.started).toISOString(),
    finishedAt: iso(session.ended),
    restUntil: iso(session.deadline),
    autoRest: session.autoRest,
    vibrate: session.buzz,
    currentExercise: session.index,
    kcal: numberOrNull(session.kcal),
    notes: session.notes,
    items: session.items.map((a) => ({
      ...targetRecord(a),
      skipped: a.skipped,
      decision: a.decision.toUpperCase() || null,
      sets: a.sets.map((r) => ({
        ...r,
        kind: kindCodes[kinds.indexOf(r.kind || 'Working')],
        effort: effortCode(r.effort),
        lastRecorded: r.id === session.lastSetId,
      })),
    })),
  }
}

type WorkoutWrite = ReturnType<typeof workoutRecord>
type Movement = WorkoutWrite['items'][number] & {
  exerciseName: string
  mode: string
  muscle: string
  secondary: string
  equipment: string
  instructions: string
  cues: string
}
export type WorkoutRecord = Omit<WorkoutWrite, 'items'> & { planName: string | null; items: Movement[] }

export function readWorkout(w: WorkoutRecord): Session {
  return {
    id: w.id,
    name: w.name,
    date: w.date,
    planId: w.planId || '',
    planName: w.planName || '',
    started: Date.parse(w.startedAt),
    ended: w.finishedAt ? Date.parse(w.finishedAt) : 0,
    deadline: w.restUntil ? Date.parse(w.restUntil) : 0,
    autoRest: w.autoRest,
    buzz: w.vibrate,
    index: w.currentExercise,
    kcal: text(w.kcal),
    notes: w.notes,
    lastSetId: w.items.flatMap((a) => a.sets).find((r) => r.lastRecorded)?.id ?? '',
    items: w.items.map((a) => ({
      ...readTarget(a, {
        id: a.exerciseId,
        name: a.exerciseName,
        mode: modes[modeCodes.indexOf(a.mode)],
        muscle: a.muscle,
        secondary: a.secondary,
        equipment: a.equipment,
        instructions: a.instructions,
        notes: a.cues,
        rest: a.restSeconds,
        favorite: false,
        archived: false,
      }),
      skipped: a.skipped,
      decision: a.decision?.toLowerCase() || '',
      sets: a.sets.map((r) => ({
        id: r.id,
        kg: r.kg,
        reps: r.reps,
        seconds: r.seconds,
        km: r.km ?? undefined,
        route: r.route ?? undefined,
        kind: kinds[kindCodes.indexOf(r.kind)],
        effort: effortLabel(r.effort),
      })),
    })),
  }
}
export function goalRecord(g: Goal) {
  return {
    id: g.id,
    direction: goalCodes[directions.indexOf(g.direction)],
    status: g.status.toUpperCase(),
    startDate: g.start,
    targetDate: g.end || null,
    baselineKg: Number(g.base),
    targetKg: Number(g.target),
    upperKg: numberOrNull(g.upper),
  }
}
export function readGoal(g: ReturnType<typeof goalRecord>): Goal {
  return {
    id: g.id,
    direction: directions[goalCodes.indexOf(g.direction)],
    status: g.status[0] + g.status.slice(1).toLowerCase(),
    start: g.startDate,
    end: g.targetDate || '',
    base: text(g.baselineKg),
    target: text(g.targetKg),
    upper: text(g.upperKg),
  }
}
export function checkRecord(c: Check) {
  return {
    id: c.id,
    date: c.date,
    energy: numberOrNull(c.energy),
    sleepHours: numberOrNull(c.sleep),
    soreness: numberOrNull(c.soreness),
    waistCm: numberOrNull(c.waist),
    notes: c.notes,
    measurements: c.measurements.map((m) => ({ ...m, cm: Number(m.cm) })),
  }
}
export function readCheck(c: ReturnType<typeof checkRecord>): Check {
  return {
    id: c.id,
    date: c.date,
    energy: text(c.energy),
    sleep: text(c.sleepHours),
    soreness: text(c.soreness),
    waist: text(c.waistCm),
    notes: c.notes,
    measurements: c.measurements.map((m) => ({ ...m, cm: text(m.cm) })),
  }
}
