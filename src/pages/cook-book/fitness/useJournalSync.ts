import { useEffect, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import client from '../../../api/client'
import { useAuth } from '../../../auth/AuthContext'
import { initial, Journal, Snapshot } from './model'
import { acknowledge, Cache, enqueue, hydrate, rebase } from './sync'
import { identity, prepareOffline } from './offline'

const url = '/cook-book/journal'
export function useJournalSync() {
  const { user } = useAuth()
  const [state, set] = useState<Cache>()
  const [status, show] = useState('Loading journal…')
  const actions = useRef<{
    save: (patch: Partial<Journal>) => boolean
    sync: () => void
    resolve: (local: boolean) => Promise<void>
  }>()
  useEffect(() => {
    let active = true
    const session = localStorage.getItem('token')
    const valid = () => active && session === localStorage.getItem('token')
    const reconnect = () => actions.current?.sync()
    async function start() {
      await Promise.resolve()
      const owner = user?.id || localStorage.getItem(await identity())
      if (!valid() || !owner) return
      const key = 'fitness:' + owner
      const legacyKey = key + ':pending'
      const legacy = localStorage.getItem(legacyKey)
      let raw = localStorage.getItem(key)
      let cache = raw ? hydrate(JSON.parse(raw)) : undefined
      if (legacy) {
        const old = hydrate(JSON.parse(legacy))
        // Old versions kept one pending full snapshot. Preserve its revision for conflict detection.
        cache = enqueue({ data: cache?.data ?? initial, revision: old.revision, queue: [] }, old.data)
        raw = JSON.stringify(cache)
        localStorage.setItem(key, raw)
        localStorage.removeItem(legacyKey)
      }
      if (cache) set(cache)
      if (user) void prepareOffline(owner).catch(() => show('Offline restart unavailable'))
      let sending = false
      const commit = (next: Cache) => {
        try {
          if (localStorage.getItem(key) !== raw) {
            show('Another tab changed the journal. Reload before editing.')
            return false
          }
          const encoded = JSON.stringify(next)
          localStorage.setItem(key, encoded)
          raw = encoded
        } catch {
          show('Device storage full. Changes not saved.')
          return false
        }
        cache = next
        set(next)
        return true
      }
      const failure = (e: unknown) => {
        if (!valid()) return
        show(
          isAxiosError(e) && e.response?.status === 409
            ? 'Conflict'
            : !navigator.onLine
              ? 'Offline'
              : 'Sync failed',
        )
      }
      async function sync() {
        if (!valid() || sending) return
        if (localStorage.getItem(key) !== raw) {
          show('Another tab changed the journal. Reload before editing.')
          return
        }
        if (!navigator.onLine) {
          show('Offline')
          return
        }
        sending = true
        try {
          if (!cache?.queue.length) {
            const { data } = await client.get<Snapshot>(url)
            if (!valid()) return
            if (!cache?.queue.length && !commit(hydrate(data))) return
          }
          while (cache?.queue.length && valid()) {
            const { data } = await client.patch<{ operation: string; revision: number }>(url, {
              ...cache.queue[0],
              revision: cache.revision,
            })
            if (!valid() || !commit(acknowledge(cache, data))) return
          }
          if (valid()) show('Synced')
        } catch (e) {
          failure(e)
        } finally {
          sending = false
        }
      }
      actions.current = {
        sync,
        save: (patch) => {
          if (!cache || !valid()) return false
          if (!commit(enqueue(cache, patch))) return false
          show('Pending sync')
          void sync()
          return true
        },
        resolve: async (local) => {
          if (
            !cache ||
            sending ||
            !confirm(
              local
                ? 'Apply pending edits over the current server version?'
                : 'Discard pending edits and use the server version?',
            )
          )
            return
          try {
            const { data } = await client.get<Snapshot>(url)
            if (!valid()) return
            if (commit(rebase(data, local ? cache.queue : []))) await sync()
          } catch (e) {
            failure(e)
          }
        },
      }
      await sync()
    }
    window.addEventListener('online', reconnect)
    window.addEventListener('focus', reconnect)
    void start().catch(() => {
      if (active) show('Journal unavailable')
    })
    return () => {
      active = false
      actions.current = undefined
      window.removeEventListener('online', reconnect)
      window.removeEventListener('focus', reconnect)
    }
  }, [user])
  return {
    state,
    status,
    retry: () => actions.current?.sync(),
    resolve: (local: boolean) => actions.current?.resolve(local),
    save: async (patch: Partial<Journal>) => actions.current?.save(patch) ?? false,
  }
}
