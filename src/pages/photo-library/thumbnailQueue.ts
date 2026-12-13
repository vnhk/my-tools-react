import { getPhotoThumbnailUrl } from './api'

const REQUEST_COOLDOWN_MS = 5 * 60 * 1000

type ThumbnailEntry = {
  requestedAt: number
  src: string | null
  retryAfterMs?: number
  listeners: Set<(src: string | null, retryAfterMs?: number) => void>
  task: ThumbnailTask | null
}

type ThumbnailTask = {
  id: string
  entry: ThumbnailEntry
}

class ThumbnailQueue {
  private active = false
  private queue: ThumbnailTask[] = []
  private entries = new Map<string, ThumbnailEntry>()

  enqueue(id: string, onReady: (src: string | null, retryAfterMs?: number) => void): () => void {
    const now = Date.now()
    this.pruneExpiredEntries(now)
    let entry = this.entries.get(id)
    if (entry && entry.requestedAt > 0 && now - entry.requestedAt >= REQUEST_COOLDOWN_MS) {
      if (entry.src?.startsWith('blob:')) URL.revokeObjectURL(entry.src)
      this.entries.delete(id)
      entry = undefined
    }

    if (entry) {
      if (entry.task === null) {
        onReady(entry.src, entry.retryAfterMs)
        return () => undefined
      }
      entry.listeners.add(onReady)
      return () => entry?.listeners.delete(onReady)
    }

    entry = { requestedAt: 0, src: null, listeners: new Set([onReady]), task: null }
    const task = { id, entry }
    entry.task = task
    this.entries.set(id, entry)
    this.queue.push(task)
    this.processNext()

    return () => {
      entry?.listeners.delete(onReady)
      if (entry?.listeners.size === 0 && entry.task && this.queue.includes(entry.task)) {
        this.queue = this.queue.filter((queued) => queued !== entry?.task)
        this.entries.delete(id)
      }
    }
  }

  cacheResult(id: string, src: string) {
    let entry = this.entries.get(id)
    if (!entry) {
      entry = { requestedAt: Date.now(), src, listeners: new Set(), task: null }
      this.entries.set(id, entry)
      return
    }
    entry.src = src
    entry.task = null
  }

  private processNext() {
    if (this.active || this.queue.length === 0) return
    const task = this.queue.shift()
    if (!task) return

    this.active = true
    task.entry.requestedAt = Date.now()
    void this.load(task.id).then(({ src, retryAfterMs }) => {
      if (retryAfterMs !== undefined) {
        task.entry.requestedAt = Date.now() - REQUEST_COOLDOWN_MS + retryAfterMs
      }
      task.entry.src = src
      task.entry.retryAfterMs = retryAfterMs
      task.entry.task = null
      task.entry.listeners.forEach((listener) => listener(src, retryAfterMs))
      task.entry.listeners.clear()
    }).finally(() => {
      this.active = false
      this.processNext()
    })
  }

  private pruneExpiredEntries(now: number) {
    for (const [id, entry] of this.entries) {
      if (entry.requestedAt > 0 && now - entry.requestedAt >= REQUEST_COOLDOWN_MS && entry.task === null) {
        if (entry.src?.startsWith('blob:')) URL.revokeObjectURL(entry.src)
        this.entries.delete(id)
      }
    }
  }

  private async load(id: string): Promise<{ src: string | null; retryAfterMs?: number }> {
    try {
      const response = await fetch(getPhotoThumbnailUrl(id))
      if (response.status === 503) {
        const retryAfterSeconds = Number(response.headers.get('Retry-After')) || 30
        return { src: null, retryAfterMs: retryAfterSeconds * 1000 }
      }
      if (!response.ok) return { src: null }
      return { src: URL.createObjectURL(await response.blob()) }
    } catch {
      return { src: null }
    }
  }
}

export const thumbnailQueue = new ThumbnailQueue()
