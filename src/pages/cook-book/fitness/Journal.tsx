import { Context } from './useJournal'
import { useJournalSync } from './useJournalSync'
import { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { initial } from './model'
import s from './fitness.module.css'
export function JournalProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const { state, save, status, retry, resolve } = useJournalSync()
  return (
    <Context.Provider value={{ data: state?.data ?? initial, revision: state?.revision, save }}>
      <div className={s.row} role="status">
        {(status !== 'Synced' ||
          location.pathname.endsWith('/workouts') ||
          location.pathname.endsWith('/exercises')) && <small>{status}</small>}
        {status.startsWith('Another tab') && <Button onClick={() => window.location.reload()}>Reload</Button>}
        {status === 'Conflict' ? (
          <>
            Newer changes exist on another device.
            <Button onClick={() => resolve(false)}>Use server</Button>
            <Button onClick={() => resolve(true)}>Apply local edits</Button>
          </>
        ) : (
          ['Offline', 'Sync failed', 'Journal unavailable'].includes(status) && (
            <Button onClick={retry}>Retry</Button>
          )
        )}
      </div>
      {(state || !location.pathname.match(/\/(workouts|exercises|plans|health|goals|progress|history)$/)) &&
        children}
    </Context.Provider>
  )
}
export function Fitness({ children }: { children: ReactNode }) {
  return (
    <div className={s.scroll}>
      <main className={s.page}>{children}</main>
    </div>
  )
}
