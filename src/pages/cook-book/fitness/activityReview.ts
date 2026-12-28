import type { DietDayDto } from '../../../api/cookBook'
import { activityCredit } from './model'

type ActivityDay = Pick<
  DietDayDto,
  'targetKcal' | 'totalKcal' | 'activityKcalPercent' | 'activityKcal' | 'activitySource'
>

export function activityPreview(day: ActivityDay, workouts: number, manual: number | null, source?: string) {
  const total = activityCredit(manual, source, workouts, 100)
  const credit = activityCredit(manual, source, workouts, day.activityKcalPercent)
  const target = day.targetKcal == null ? null : day.targetKcal + credit
  return { total, credit, target, remaining: target == null ? null : target - day.totalKcal }
}

export function validManualKcal(text: string) {
  return text.trim() !== '' && Number.isInteger(+text) && +text >= 0 && +text <= 2147483647
}
