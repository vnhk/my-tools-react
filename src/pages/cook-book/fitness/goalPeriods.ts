import { plus, startOfWeek } from './model'
import type { Point } from './performance'

export const periods = { WEEK: 'week', MONTH: 'month', YEAR: 'year' }
export type Period = keyof typeof periods

function periodEnd(date: string, cadence: Period) {
  if (cadence === 'WEEK') return plus(startOfWeek(date), 6)
  if (cadence === 'YEAR') return date.slice(0, 4) + '-12-31'
  const last = new Date(date.slice(0, 7) + '-01T12:00:00')
  last.setMonth(last.getMonth() + 1, 0)
  return date.slice(0, 8) + last.getDate()
}

// Include empty periods so a past success cannot carry over to another week.
export function periodTotals(points: Point[], cadence: Period, target: number, start: string, day: string, deadline: string | null) {
  const totals: Point[] = []
  let index = 0
  let date = start
  while (date <= day && (!deadline || date <= deadline)) {
    const end = periodEnd(date, cadence)
    const until = deadline && deadline < end ? deadline : end
    const total: Point = { date, until, value: 0 }
    while (index < points.length && points[index].date <= until && points[index].date <= day) {
      const point = points[index++]
      if (point.date < date) continue
      total.value += point.value
      // Avoid losing a completion to floating point addition of fractional kilometers.
      total.value = Number(total.value.toPrecision(14))
      if (total.value >= target && !total.reached) total.reached = point.date
    }
    totals.push(total)
    if (until >= day || until === deadline) break
    date = plus(until, 1)
  }
  return totals
}
