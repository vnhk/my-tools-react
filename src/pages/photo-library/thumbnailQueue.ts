import { fetchPhotoThumbnailBatch, type PhotoThumbnailBatchItem } from './api'

const MAX_BATCH_SIZE = 10
const READY_CACHE_MS = 5 * 60 * 1000
const DEFAULT_RETRY_MS = 15 * 1000

type EntryState = 'queued' | 'sending' | 'pending' | 'ready' | 'missing'
type ThumbnailListener = (src: string | null) => void

type ThumbnailEntry = {
  id: string
  state: EntryState
  src: string | null
  expiresAt: number
  listeners: Set<ThumbnailListener>
  retryTimer: ReturnType<typeof setTimeout> | null
}

class ThumbnailQueue {
  private queue: ThumbnailEntry[] = []
  private entries = new Map<string, ThumbnailEntry>()
  private flushTimer: ReturnType<typeof setTimeout> | null = null
  private requestInFlight = false

  enqueue(id: string, listener: ThumbnailListener): () => void {
    this.pruneExpiredEntries()
    let entry = this.entries.get(id)

    if (!entry) {
      entry = this.createQueuedEntry(id)
    }
    entry.listeners.add(listener)

    if (entry.state === 'ready' || entry.state === 'missing') {
      listener(entry.src)
    } else if (entry.state === 'pending' && !entry.retryTimer) {
      this.scheduleRetry(entry, 0)
    }

    return () => {
      entry?.listeners.delete(listener)
      if (!entry || entry.listeners.size > 0) return

      if (entry.state === 'queued') {
        this.queue = this.queue.filter(queued => queued !== entry)
        this.entries.delete(id)
      } else if (entry.state === 'pending' && entry.retryTimer) {
        clearTimeout(entry.retryTimer)
        entry.retryTimer = null
      }
    }
  }

  cacheResult(id: string, src: string) {
    let entry = this.entries.get(id)
    if (!entry) {
      entry = {
        id,
        state: 'ready',
        src,
        expiresAt: Date.now() + READY_CACHE_MS,
        listeners: new Set(),
        retryTimer: null,
      }
      this.entries.set(id, entry)
      return
    }

    if (entry.retryTimer) clearTimeout(entry.retryTimer)
    entry.retryTimer = null
    entry.state = 'ready'
    entry.src = src
    entry.expiresAt = Date.now() + READY_CACHE_MS
    entry.listeners.forEach(callback => callback(src))
  }

  private createQueuedEntry(id: string): ThumbnailEntry {
    const entry: ThumbnailEntry = {
      id,
      state: 'queued',
      src: null,
      expiresAt: 0,
      listeners: new Set(),
      retryTimer: null,
    }
    this.entries.set(id, entry)
    this.queue.push(entry)
    this.scheduleFlush()
    return entry
  }

  private scheduleFlush(delayMs = 25) {
    if (this.flushTimer || this.requestInFlight || this.queue.length === 0) return
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null
      void this.flushNextBatch()
    }, delayMs)
  }

  private async flushNextBatch() {
    if (this.requestInFlight || this.queue.length === 0) return
    const batch = this.queue.splice(0, MAX_BATCH_SIZE)
        .filter(entry => entry.state === 'queued' && entry.listeners.size > 0)
    if (batch.length === 0) {
      this.scheduleFlush(0)
      return
    }

    this.requestInFlight = true
    batch.forEach(entry => { entry.state = 'sending' })
    try {
      const results = await fetchPhotoThumbnailBatch(batch.map(entry => entry.id))
      const resultsById = new Map(results.map(result => [result.id, result]))
      batch.forEach(entry => this.handleBatchResult(entry, resultsById.get(entry.id)))
    } catch {
      batch.forEach(entry => this.scheduleRetry(entry, DEFAULT_RETRY_MS))
    } finally {
      this.requestInFlight = false
      this.scheduleFlush(0)
    }
  }

  private handleBatchResult(entry: ThumbnailEntry, result?: PhotoThumbnailBatchItem) {
    if (!result || result.status === 'PENDING' || (result.status === 'REJECTED' && result.retryAfterSeconds != null)) {
      const retryMs = result?.retryAfterSeconds ? result.retryAfterSeconds * 1000 : DEFAULT_RETRY_MS
      this.scheduleRetry(entry, retryMs)
      return
    }

    if (result.status === 'NOT_FOUND' || !result.thumbnailBytes) {
      entry.state = 'missing'
      entry.src = null
      entry.expiresAt = Date.now() + READY_CACHE_MS
      entry.listeners.forEach(callback => callback(null))
      return
    }

    const binary = atob(result.thumbnailBytes)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index++) {
      bytes[index] = binary.charCodeAt(index)
    }
    entry.state = 'ready'
    entry.src = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: 'image/jpeg' }))
    entry.expiresAt = Date.now() + READY_CACHE_MS
    entry.listeners.forEach(callback => callback(entry.src))
  }

  private scheduleRetry(entry: ThumbnailEntry, delayMs: number) {
    entry.state = 'pending'
    entry.src = null
    if (entry.retryTimer) clearTimeout(entry.retryTimer)
    if (entry.listeners.size === 0) {
      entry.retryTimer = null
      return
    }
    entry.retryTimer = setTimeout(() => {
      entry.retryTimer = null
      if (this.entries.get(entry.id) !== entry || entry.listeners.size === 0) return
      entry.state = 'queued'
      this.queue.push(entry)
      this.scheduleFlush(0)
    }, delayMs)
  }

  private pruneExpiredEntries() {
    const now = Date.now()
    for (const [id, entry] of this.entries) {
      if (entry.expiresAt > 0 && entry.expiresAt <= now) {
        if (entry.listeners.size > 0) {
          entry.expiresAt = now + READY_CACHE_MS
          continue
        }
        if (entry.src?.startsWith('blob:')) URL.revokeObjectURL(entry.src)
        this.entries.delete(id)
      }
    }
  }
}

export const thumbnailQueue = new ThumbnailQueue()
