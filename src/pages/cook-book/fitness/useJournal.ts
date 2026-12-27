import { createContext, useContext } from 'react'
import type { Journal } from './model'
export const Context = createContext<{
  data: Journal
  save: (patch: Partial<Journal>) => Promise<boolean>
} | null>(null)
export function useJournal() {
  return useContext(Context)!
}
