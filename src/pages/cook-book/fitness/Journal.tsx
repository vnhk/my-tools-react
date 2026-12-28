import { Context } from './useJournal'
import { useJournalSync } from './useJournalSync'
import { useActivityReviews } from './useActivityReviews'
import { ActivityDialog } from './ActivityDialog'
import { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { burned, initial } from './model'
import s from './fitness.module.css'
export function JournalProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const { state, save, status, retry, resolve, syncedSessions } = useJournalSync()
  const reviews = useActivityReviews(syncedSessions)
  const data = state?.data ?? initial
  const day = reviews.day
  return (
    <Context.Provider
      value={{
        data,
        revision: state?.revision,
        save,
        editActivity: reviews.edit,
        activityVersion: reviews.activityVersion,
      }}
    >
      <div className={s.row} role="status">
        {(status !== 'Synced' ||
          location.pathname.endsWith('/workouts') ||
          location.pathname.endsWith('/exercises')) && <small>{status}</small>}
        {status.startsWith('Another tab') && <Button onClick={() => window.location.reload()}>Reload</Button>}
        {reviews.failed && <Button onClick={reviews.retry}>Retry loading activity changes</Button>}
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
      {day && (
        <ActivityDialog
          key={day.activityReviewId ?? day.date}
          day={day}
          workouts={burned(data.sessions, day.date)}
          missing={data.sessions.filter((w) => w.date === day.date && w.ended && !w.kcal).length}
          close={reviews.close}
          saved={reviews.saved}
          reload={() => {
            reviews.saved()
            retry()
          }}
        />
      )}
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
