import { createContext, useContext } from 'react'
import type { Journal } from './model'
import type { DietDayDto } from '../../../api/cookBook'
export const Context = createContext<{
  editActivity: (day: DietDayDto) => void
  activityVersion: number
  revision?: number
  data: Journal
  save: (patch: Partial<Journal>) => Promise<boolean>
} | null>(null)
export function useJournal() {
  return useContext(Context)!
}
