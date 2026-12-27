import { Context } from './useJournal'
import { useState, useEffect, useRef, ReactNode } from 'react'
import client from '../../../api/client'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../../auth/AuthContext'
import { Button } from '../../../components/ui/Button'
import { initial, Journal, Snapshot, reconcile } from './model'
import { identity, prepareOffline } from './offline'
import s from './fitness.module.css'
const url = '/cook-book/journal'
export function JournalProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const location = useLocation()
  const [state, set] = useState<Snapshot>()
  const [status, show] = useState('Loading journal…')
  const current = useRef<Snapshot>()
  const key = useRef('')
  const sending = useRef(false)
  const retry = useRef<() => void>(() => {})
  useEffect(() => {
    let active = true
    sending.current = false
    async function start() {
      await Promise.resolve()
      const owner = user?.id || localStorage.getItem(await identity())
      if (!active || !owner) return
      key.current = 'fitness:' + owner
      const keyName = key.current
      if (user) void prepareOffline(owner).catch(() => show('Offline restart unavailable'))
      const pending = () => localStorage.getItem(keyName + ':pending')
      function display(value: Snapshot) {
        current.current = { ...value, data: { ...initial, ...value.data } }
        const existing = current.current.data.exercises
        current.current.data.exercises = [
          ...existing,
          ...initial.exercises.filter((x) => !existing.some((v) => v.id === x.id)),
        ]
        set(current.current)
      }
      const cached = pending() || localStorage.getItem(keyName)
      if (cached) display(JSON.parse(cached))
      async function sync() {
        if (sending.current || !active) return
        sending.current = true
        try {
          let remote = (await client.get<Snapshot>(url)).data
          if (!active) return
          while (pending()) {
            const local: Snapshot = JSON.parse(pending()!)
            const result = reconcile(local, remote)
            if (result === 'conflict') {
              show('Conflict')
              return
            }
            if (result === 'pending') remote = (await client.put<Snapshot>(url, local)).data
            const latest = pending()
            if (latest && latest !== JSON.stringify(local)) {
              const next: Snapshot = JSON.parse(latest)
              if (next.revision !== local.revision) {
                show('Conflict')
                return
              }
              next.revision = remote.revision
              localStorage.setItem(keyName + ':pending', JSON.stringify(next))
              if (active) display(next)
            } else localStorage.removeItem(keyName + ':pending')
          }
          localStorage.setItem(keyName, JSON.stringify(remote))
          if (active) {
            display(remote)
            show('Synced')
          }
        } catch {
          if (active) show(!navigator.onLine ? 'Offline' : 'Sync failed')
        } finally {
          sending.current = false
        }
      }
      retry.current = sync
      await sync()
    }
    const reconnect = () => retry.current()
    window.addEventListener('online', reconnect)
    window.addEventListener('focus', reconnect)
    void start().catch(() => show('Journal unavailable'))
    return () => {
      active = false
      window.removeEventListener('online', reconnect)
      window.removeEventListener('focus', reconnect)
    }
  }, [user])
  async function save(patch: Partial<Journal>) {
    if (!current.current) return false
    const next = { ...current.current, data: { ...current.current.data, ...patch } }
    try {
      localStorage.setItem(key.current + ':pending', JSON.stringify(next))
    } catch {
      show('Device storage full. Changes not saved.')
      return false
    }
    current.current = next
    set(next)
    show('Pending sync')
    retry.current()
    return true
  }
  return (
    <Context.Provider value={{ data: state?.data ?? initial, save }}>
      <div className={s.row} role="status">
        {(status !== 'Synced' ||
          location.pathname.endsWith('/workouts') ||
          location.pathname.endsWith('/exercises')) && <small>{status}</small>}
        {status === 'Conflict' ? (
          <>
            Newer changes exist on another device.
            <Button
              onClick={() => {
                if (confirm('Discard local changes and load the server version?')) {
                  localStorage.removeItem(key.current + ':pending')
                  retry.current()
                }
              }}
            >
              Use server
            </Button>
            <Button
              onClick={async () => {
                if (confirm('Replace all remote journal changes with this device?') && current.current) {
                  current.current.revision = (await client.get<Snapshot>(url)).data.revision
                  await save({})
                }
              }}
            >
              Keep local
            </Button>
          </>
        ) : (
          ['Offline', 'Sync failed', 'Journal unavailable'].includes(status) && (
            <Button onClick={() => retry.current()}>Retry</Button>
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
