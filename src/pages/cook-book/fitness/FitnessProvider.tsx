import { Context } from './useFitness'
import { useFitnessSync } from './useFitnessSync'
import { useActivityReviews } from './useActivityReviews'
import { ActivityDialog } from './ActivityDialog'
import { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { burned, initial } from './model'
import s from './fitness.module.css'
export function FitnessProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const { state, save, status, retry, resolve, syncedSessions } = useFitnessSync()
  const reviews = useActivityReviews(syncedSessions)
  const data = state?.data ?? initial
  const day = reviews.day
  return (
    <Context.Provider
      value={{
        data,
        status,
        revision: state?.revision,
        save,
        editActivity: reviews.edit,
        activityVersion: reviews.activityVersion,
      }}
    >
      {(!['Synced', 'Pending sync'].includes(status) || reviews.failed) && (
        <div className={s.notice} role="status">
          {status !== 'Synced' && <strong>{status}</strong>}
          {status === 'Offline' && state && (
            <span>Changes are saved on this device until you reconnect.</span>
          )}
          {status.startsWith('Another tab') && (
            <Button onClick={() => window.location.reload()}>Reload</Button>
          )}
          {reviews.failed && <Button onClick={reviews.retry}>Retry loading activity changes</Button>}
          {status === 'Workout conflict' ? (
            <>
              <span>
                The server has a finished workout or another workout in progress. Your local edits are still
                on this device.
              </span>
              <Button onClick={() => resolve(false)}>Use server</Button>
            </>
          ) : status === 'Conflict' ? (
            <>
              The server rejected a pending change.
              <Button onClick={() => resolve(false)}>Use server</Button>
              <Button onClick={() => resolve(true)}>Apply local edits</Button>
            </>
          ) : (
            ['Offline', 'Sync failed', 'Fitness data unavailable'].includes(status) && (
              <Button onClick={retry}>Retry</Button>
            )
          )}
        </div>
      )}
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
      <div className={s.page}>{children}</div>
    </div>
  )
}
