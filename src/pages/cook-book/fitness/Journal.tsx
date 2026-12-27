import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import client from '../../../api/client'
import { Button } from '../../../components/ui/Button'
import { initial, Journal } from './model'
import s from './fitness.module.css'
const url = '/cook-book/journal'
export type Snapshot = { data: Journal; revision: number }
const Context = createContext<{ data: Journal; save: (patch: Partial<Journal>) => Promise<boolean> } | null>(
  null,
)
export function useJournal() {
  return useContext(Context)!
}
export function JournalProvider({ children }: { children: ReactNode }) {
  const [state, set] = useState<Snapshot>()
  const [error, fail] = useState('')
  useEffect(() => {
    let active = true
    client
      .get<Snapshot>(url)
      .then((r) => {
        if (active) set({ ...r.data, data: { ...initial, ...r.data.data } })
      })
      .catch(() => fail('Journal unavailable.'))
    return () => {
      active = false
    }
  }, [])
  async function save(patch: Partial<Journal>) {
    if (!state) return false
    try {
      set((await client.put<Snapshot>(url, { ...state, data: { ...state.data, ...patch } })).data)
      fail('')
      return true
    } catch {
      fail('Could not save. Check your connection or reload to see newer edits.')
      return false
    }
  }
  return (
    <Context.Provider value={{ data: state?.data ?? initial, save }}>
      {error && (
        <div role="alert">
          {error}
          <Button onClick={() => location.reload()}>Reload</Button>
        </div>
      )}
      {state ? children : !error && 'Loading journal…'}
    </Context.Provider>
  )
}
export function Fitness({ children }: { children: ReactNode }) {
  return (
    <div className={s.scroll}>
      <main className={s.page}>
        <JournalProvider>{children}</JournalProvider>
      </main>
    </div>
  )
}
