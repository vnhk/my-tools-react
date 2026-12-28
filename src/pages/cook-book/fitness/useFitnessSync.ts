import { useEffect, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import { loadFitness, saveOperation } from '../../../api/fitness'
import { useAuth } from '../../../auth/AuthContext'
import { FitnessData } from './model'
import { acknowledge, Cache, enqueue, hydrate, rebase } from './sync'
import { identity, prepareOffline } from './offline'

export function useFitnessSync() {
  const { user } = useAuth()
  const [state, set] = useState<Cache>()
  const [syncedSessions, setSyncedSessions] = useState<FitnessData['sessions']>()
  const [status, show] = useState('Loading fitness data…')
  const actions = useRef<{
    save: (patch: Partial<FitnessData>) => boolean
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
      const key = 'fitness-v2:' + owner
      let raw = localStorage.getItem(key)
      let cache = raw ? hydrate(JSON.parse(raw)) : undefined
      if (cache) set(cache)
      if (user) void prepareOffline(owner).catch(() => show('Offline restart unavailable'))
      let sending = false
      const commit = (next: Cache) => {
        try {
          if (localStorage.getItem(key) !== raw) {
            show('Another tab changed fitness data. Reload before editing.')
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
          isAxiosError(e) && [400, 404, 409].includes(e.response?.status ?? 0) && cache?.queue.length
            ? 'Conflict'
            : !navigator.onLine
              ? 'Offline'
              : 'Sync failed',
        )
      }
      async function sync() {
        if (!valid() || sending) return
        if (localStorage.getItem(key) !== raw) {
          show('Another tab changed fitness data. Reload before editing.')
          return
        }
        if (!navigator.onLine) {
          show('Offline')
          return
        }
        sending = true
        try {
          if (!cache?.queue.length) {
            const data = await loadFitness(cache)
            if (!valid()) return
            if (!cache?.queue.length && !commit(data)) return
          }
          while (cache?.queue.length && valid()) {
            const receipt = await saveOperation(cache.queue[0], cache.versions)
            if (!valid() || !commit(acknowledge(cache, receipt.operation, receipt.workout))) return
          }
          if (valid()) {
            setSyncedSessions(cache?.data.sessions)
            show('Synced')
          }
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
          const original = cache
          sending = true
          try {
            const data = await loadFitness(original)
            if (!valid()) return
            if (cache !== original) {
              show('Conflict')
              return
            }
            let resolved: Cache
            try {
              resolved = rebase(data, local ? cache.queue : [])
            } catch {
              show('Workout conflict')
              return
            }
            if (!commit(resolved)) return
          } catch (e) {
            failure(e)
            return
          } finally {
            sending = false
          }
          await sync()
        },
      }
      await sync()
    }
    window.addEventListener('online', reconnect)
    window.addEventListener('focus', reconnect)
    void start().catch(() => {
      if (active) show('Fitness data unavailable')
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
    syncedSessions,
    status,
    retry: () => actions.current?.sync(),
    resolve: (local: boolean) => actions.current?.resolve(local),
    save: async (patch: Partial<FitnessData>) => actions.current?.save(patch) ?? false,
  }
}
