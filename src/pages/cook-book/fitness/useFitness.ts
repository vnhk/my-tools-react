import { createContext, useContext } from 'react'
import type { FitnessData } from './model'
import type { DietDayDto } from '../../../api/cookBook'
export const Context = createContext<{
  editActivity: (day: DietDayDto) => void
  activityVersion: number
  revision?: number
  status: string
  data: FitnessData
  save: (patch: Partial<FitnessData>) => Promise<boolean>
} | null>(null)
export function useFitness() {
  return useContext(Context)!
}
