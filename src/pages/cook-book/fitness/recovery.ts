import { readings } from './measurements'
import { check, type Check, type Session } from './model'
import type { DietChartDataDto } from '../../../api/cookBook'

export function recoverySeries(
  checks: Check[],
  sessions: Session[],
  from: string,
  to: string,
  chart?: DietChartDataDto,
) {
  const entries = new Map(checks.map((c) => [c.date, c]))
  const workouts = new Map<string, number>()
  for (const w of sessions) if (w.ended) workouts.set(w.date, (workouts.get(w.date) ?? 0) + 1)
  const calories = new Map<string, number>()
  chart?.labels.forEach((date, i) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) calories.set(date, chart.consumedKcal[i])
  })
  return [...new Set([...entries.keys(), ...workouts.keys(), ...calories.keys()])]
    .filter((date) => date >= from && date <= to)
    .sort()
    .map((date) => {
      const c = entries.get(date) ?? check(date)
      return {
        ...c,
        training: workouts.get(date) ?? 0,
        calories: calories.get(date) ?? null,
        ...Object.fromEntries(Array.from(readings(c), ([name, cm]) => [name + ' (cm)', +cm])),
      }
    })
}
