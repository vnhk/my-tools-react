import { plus, today, type Session } from './model'

type WorkoutWindow = Pick<Session, 'date' | 'started' | 'ended'>
export const clock = (at: number) => new Date(at).toTimeString().slice(0, 5)

export function workoutClock(w: WorkoutWindow, now = Date.now()) {
  const end = w.ended || now
  return { start: clock(w.started), end: clock(end), originalEnd: end, originalDate: w.date }
}

export type WorkoutClock = ReturnType<typeof workoutClock>

function localTime(date: string, time: string) {
  const at = Date.parse(date + 'T' + time)
  return Number.isFinite(at) && clock(at) === time && today(new Date(at)) === date ? at : NaN
}

export function resolveWorkoutTime(w: WorkoutWindow, input: WorkoutClock) {
  const { start, end, originalEnd, originalDate } = input
  if (!w.date || !start || !end || originalEnd < w.started) return null
  const unchanged = start === clock(w.started) && end === clock(originalEnd)
  // Preserve precise timestamps on unrelated history edits, including legacy backdated entries.
  if (unchanged && originalDate === w.date && (w.ended || today(new Date(w.started)) === w.date))
    return { started: w.started, ended: originalEnd }
  const started = localTime(w.date, start)
  const ended = unchanged ? started + (originalEnd - w.started) :
    localTime(end < start ? plus(w.date, 1) : w.date, end)
  return ended > started ? { started, ended } : null
}

type Span = Pick<Session, 'started' | 'ended'>

export const elapsedSeconds = (w: Span) => Math.max(0, (w.ended - w.started) / 1000)

export function elapsedText(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  if (!minutes) return Math.floor(seconds) + ' sec'
  return minutes < 60 ? minutes + ' min' : Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min'
}

export function daysLater(w: Span) {
  return (Date.parse(today(new Date(w.ended))) - Date.parse(today(new Date(w.started)))) / 86400000
}

export function workoutRange(w: Span) {
  const days = daysLater(w)
  const suffix = days === 1 ? ' (+1 day)' : days > 1 ? ' (+' + days + ' days)' : ''
  return clock(w.started) + '–' + clock(w.ended) + suffix
}

export function trainingTime(sessions: Span[]) {
  const durations = sessions.filter(w => w.ended).map(elapsedSeconds)
  const total = durations.reduce((sum, duration) => sum + duration, 0)
  return { total, average: total / (durations.length || 1), longest: Math.max(0, ...durations) }
}
