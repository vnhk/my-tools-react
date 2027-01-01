import { periodTotals, periods, type Period } from './goalPeriods'
import { videoTime } from '../../../utils/mediaTime'
import { circumferences, readings } from './measurements'
import { cardioRates, durationText, paceText } from './duration'
import { elapsedSeconds } from './workoutTime'
import { timed, today, weighted, type Check, type Exercise, type FitnessData, type Result } from './model'

export const metricLabels = {
  INCREASE: 'Increase to', DECREASE: 'Decrease to',
  LOAD: 'Weight', ASSISTANCE: 'Maximum assistance', REPS: 'Repetitions',
  DURATION: 'Duration', DISTANCE: 'Distance', SPEED: 'Speed', PACE: 'Pace',
  WORKOUTS: 'Completed workouts', TRAINING_DAYS: 'Training days', WORKOUT_TIME: 'Training time',
  TOTAL_DISTANCE: 'Distance', TOTAL_DURATION: 'Duration', TOTAL_REPS: 'Repetitions',
}
export type Metric = keyof typeof metricLabels
export type PerformanceGoal = {
  id: string
  metric: Metric
  measurement: string | null
  exerciseId: string | null
  targetValue: number
  repetitions: number | null
  maxSeconds: number | null
  startDate: string
  targetDate: string | null
  cadence: Period | null
  archived: boolean
}
export type Point = { date: string; value: number; seconds?: number; until?: string; reached?: string }

export function measurementOptions(checks: Check[], selected?: string | null) {
  const names = new Set(circumferences)
  for (const check of checks) for (const name of readings(check).keys()) names.add(name)
  if (selected) names.add(selected)
  return [...names]
}

export function exerciseMetrics(x: Exercise, recurring = false): Metric[] {
  if (recurring) {
    if (!timed(x)) return ['TOTAL_REPS']
    return x.mode === 'Cardio' ? ['TOTAL_DISTANCE', 'TOTAL_DURATION'] : ['TOTAL_DURATION']
  }
  if (timed(x)) return x.mode === 'Cardio' ? ['DISTANCE', 'DURATION', 'SPEED', 'PACE'] : ['DURATION']
  if (!weighted(x)) return ['REPS']
  return [x.mode === 'Assisted kg' ? 'ASSISTANCE' : 'LOAD', 'REPS']
}

export const usesLoad = (metric: Metric) => metric === 'LOAD' || metric === 'ASSISTANCE'

export const workoutMetrics = ['WORKOUTS', 'TRAINING_DAYS', 'WORKOUT_TIME'] as const
export const workoutMetric = (m: string): m is typeof workoutMetrics[number] => workoutMetrics.some(v => v === m)
export const maxTrainingDays = { WEEK: 7, MONTH: 31, YEAR: 366 }
export const durationMetric = (m: Metric) => m === 'DURATION' || m === 'TOTAL_DURATION' || m === 'WORKOUT_TIME'
export const secondsTarget = (m: Metric) => durationMetric(m) || m === 'PACE'
export const distanceMetric = (m: Metric) => m === 'DISTANCE' || m === 'TOTAL_DISTANCE'

export function validPerformance(g: PerformanceGoal) {
  const value = g.targetValue
  if (!g.startDate || (g.targetDate && g.targetDate < g.startDate)) return false
  if (!Number.isFinite(value) || value < 0 || (!value && g.metric !== 'ASSISTANCE')) return false
  if (!!g.cadence !== (workoutMetric(g.metric) || g.metric.startsWith('TOTAL_'))) return false
  if (workoutMetric(g.metric) && (g.exerciseId || g.measurement)) return false
  if (g.metric === 'TRAINING_DAYS' && (!g.cadence || value > maxTrainingDays[g.cadence])) return false
  if ((g.metric === 'PACE' || g.metric === 'SPEED') && (!g.exerciseId || g.measurement)) return false
  if (!usesLoad(g.metric) && g.repetitions != null) return false
  if (g.maxSeconds !== null && g.metric !== 'DISTANCE') return false
  if (workoutMetric(g.metric) || g.metric === 'REPS' || g.metric === 'TOTAL_REPS' || secondsTarget(g.metric))
    return Number.isSafeInteger(value)
  if (usesLoad(g.metric)) return !!g.repetitions && Number.isInteger(g.repetitions) && g.repetitions > 0 && g.repetitions <= 2147483647
  return g.maxSeconds === null || (Number.isInteger(g.maxSeconds) && g.maxSeconds > 0 && g.maxSeconds <= 2147483647)
}

export function formatValue(metric: Metric, value: number) {
  if (metric === 'PACE') return paceText(value, true)
  if (metric === 'SPEED') return Number(value.toFixed(3)) + ' km/h'
  if (metric === 'WORKOUT_TIME') return durationText(value)
  if (durationMetric(metric)) return videoTime(value)
  if (metric === 'WORKOUTS') return value + (value === 1 ? ' workout' : ' workouts')
  if (metric === 'TRAINING_DAYS') return value + (value === 1 ? ' training day' : ' training days')
  const unit = usesLoad(metric) ? 'kg' : distanceMetric(metric) ? 'km' : metric.endsWith('REPS') ? 'reps' : 'cm'
  return Number(value.toFixed(3)) + ' ' + unit
}

export function targetText(g: PerformanceGoal) {
  const value = formatValue(g.metric, g.targetValue)
  if (g.metric === 'SPEED') return 'At least ' + value
  if (g.metric === 'PACE') return value + ' or faster'
  if (g.cadence) return value + ' per ' + periods[g.cadence]
  if (g.measurement) return metricLabels[g.metric] + ' ' + value
  if (g.repetitions) {
    const load = g.metric === 'ASSISTANCE' ? 'At most ' + value + ' assistance' : value
    return load + ' × ' + g.repetitions + (g.repetitions === 1 ? ' rep' : ' reps')
  }
  return g.maxSeconds ? value + ' in ' + videoTime(g.maxSeconds) + ' or less' : value
}

function effort(g: PerformanceGoal, r: Result) {
  if (g.metric === 'SPEED') return cardioRates(r)?.speed
  if (g.metric === 'PACE') return cardioRates(r)?.pace
  if (usesLoad(g.metric)) return r.reps >= (g.repetitions ?? 1) ? r.kg : undefined
  if (distanceMetric(g.metric)) return r.km && (!g.maxSeconds || r.seconds > 0) ? r.km : undefined
  return durationMetric(g.metric) ? r.seconds : r.reps
}

export function goalPoints(g: PerformanceGoal, data: FitnessData, day = today()): Point[] {
  const inRange = (date: string) => date >= g.startDate && date <= day && (!g.targetDate || date <= g.targetDate)
  const points: Point[] = []
  if (g.measurement) {
    for (const check of data.checks) {
      if (!inRange(check.date)) continue
      const value = readings(check).get(g.measurement)
      if (value) points.push({ date: check.date, value: Number(value) })
    }
  } else {
    const countedDates = g.metric === 'TRAINING_DAYS' ? new Set<string>() : undefined
    for (const session of data.sessions) {
      if (!session.ended || !inRange(session.date)) continue
      if (g.metric === 'WORKOUT_TIME') {
        points.push({ date: session.date, value: elapsedSeconds(session) })
        continue
      }
      if (g.metric === 'WORKOUTS' || countedDates) {
        if (countedDates?.has(session.date)) continue
        if (session.items.some(a => !a.skipped && a.sets.some(r => r.kind !== 'Warm-up'))) {
          countedDates?.add(session.date)
          points.push({ date: session.date, value: 1 })
        }
        continue
      }
      for (const activity of session.items) {
        if (activity.skipped || activity.x.id !== g.exerciseId || !exerciseMetrics(activity.x, !!g.cadence).includes(g.metric)) continue
        for (const set of activity.sets) {
          if (set.kind === 'Warm-up') continue
          const value = effort(g, set)
          if (value != null) points.push({ date: session.date, value, seconds: set.seconds })
        }
      }
    }
  }
  points.sort((a, b) => a.date.localeCompare(b.date))
  return g.cadence ? periodTotals(points, g.cadence, g.targetValue, g.startDate, day, g.targetDate) : points
}

export function evaluate(g: PerformanceGoal, points: Point[]) {
  if (g.cadence) {
    const current: Point | undefined = points[points.length - 1]
    const achieved = current?.reached ? { date: current.reached } : undefined
    const percent = achieved ? 100 : Math.min(99, Math.floor(100 * (current?.value ?? 0) / g.targetValue))
    return { current, achieved, percent }
  }
  const lower = g.metric === 'DECREASE' || g.metric === 'ASSISTANCE' || g.metric === 'PACE'
  const ratio = (p: Point) => {
    if (lower) return p.value <= g.targetValue ? 1 : g.targetValue / p.value
    const time = g.maxSeconds ? g.maxSeconds / (p.seconds || Infinity) : Infinity
    return Math.min(p.value / g.targetValue, time)
  }
  const achieved = points.find(p => ratio(p) >= 1)
  const best = points.reduce<Point | undefined>((top, p) => {
    if (!top) return p
    if (lower) return p.value <= top.value ? p : top
    if (g.maxSeconds && p.value >= g.targetValue && top.value >= g.targetValue)
      return (p.seconds ?? Infinity) <= (top.seconds ?? Infinity) ? p : top
    return ratio(p) >= ratio(top) ? p : top
  }, undefined)
  const current = g.measurement ? points[points.length - 1] : best
  let fraction = current ? ratio(current) : 0
  if (g.measurement && current) {
    const start = points[0].value
    if (start !== g.targetValue) fraction = (current.value - start) / (g.targetValue - start)
  }
  const percent = achieved ? 100 : Math.min(99, Math.max(0, Math.floor(fraction * 100)))
  return { achieved, current, percent }
}
