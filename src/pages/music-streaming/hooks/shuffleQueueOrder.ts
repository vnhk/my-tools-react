import { useRef } from 'react'
import { pickHarmonicCandidate } from '../harmonicMixing'
import type { AudioTrack } from '../types'

export function buildShuffleOrder(tracks: AudioTrack[], firstIndex: number): number[] {
  const order = firstIndex >= 0 && firstIndex < tracks.length ? [firstIndex] : []
  const remaining = tracks.map((_, index) => index).filter(index => index !== firstIndex)
  let previousTrack = order.length > 0 ? tracks[firstIndex] : null

  while (remaining.length > 0) {
    const candidates = remaining.map(index => ({track: tracks[index], originalIndex: index}))
    const harmonicIndex = previousTrack ? pickHarmonicCandidate(previousTrack, candidates) : null
    const nextIndex = harmonicIndex ?? remaining[Math.floor(Math.random() * remaining.length)]
    if (nextIndex === undefined) break
    order.push(nextIndex)
    remaining.splice(remaining.indexOf(nextIndex), 1)
    previousTrack = tracks[nextIndex]
  }

  return order
}

export class ShuffleQueueOrder {
  private order: number[] = []
  private cursor = -1

  get length() {
    return this.order.length
  }

  reset(order: number[], currentIndex: number) {
    this.order = order
    this.cursor = order.indexOf(currentIndex)
  }

  next(
    queueSize: number,
    currentIndex: number,
    repeatAll: boolean,
    buildCycle: () => number[],
  ): number | null {
    if (this.order.length !== queueSize) {
      this.reset(buildCycle(), currentIndex)
    }

    const currentPosition = this.order.indexOf(currentIndex)
    if (currentPosition >= 0) this.cursor = currentPosition

    if (this.cursor + 1 < this.order.length) {
      this.cursor += 1
      return this.order[this.cursor] ?? null
    }

    if (!repeatAll || this.order.length === 0) return null

    const nextCycle = buildCycle()
    if (nextCycle.length > 1 && nextCycle[0] === currentIndex) {
      ;[nextCycle[0], nextCycle[1]] = [nextCycle[1], nextCycle[0]]
    }
    this.reset(nextCycle, -1)
    this.cursor = 0
    return this.order[0] ?? null
  }

  previous(): number | null {
    if (this.cursor <= 0) return null
    this.cursor -= 1
    return this.order[this.cursor] ?? null
  }

  append(index: number, random = Math.random) {
    const insertionStart = Math.max(0, this.cursor + 1)
    const insertionIndex = insertionStart + Math.floor(random() * (this.order.length - insertionStart + 1))
    this.order.splice(insertionIndex, 0, index)
  }

  remove(index: number) {
    const position = this.order.indexOf(index)
    if (position >= 0) {
      this.order.splice(position, 1)
      if (position <= this.cursor) this.cursor -= 1
    }
    this.order = this.order.map(queueIndex => queueIndex > index ? queueIndex - 1 : queueIndex)
    if (this.cursor >= this.order.length) this.cursor = this.order.length - 1
  }
}

export function useShuffleQueueOrder() {
  const orderRef = useRef(new ShuffleQueueOrder())
  const reset = (tracks: AudioTrack[], currentIndex: number) => {
    orderRef.current.reset(buildShuffleOrder(tracks, currentIndex), currentIndex)
  }
  const next = (tracks: AudioTrack[], currentIndex: number, repeatAll: boolean) =>
    orderRef.current.next(tracks.length, currentIndex, repeatAll, () => buildShuffleOrder(tracks, -1))
  const append = (tracks: AudioTrack[], currentIndex: number, newIndex: number) => {
    if (orderRef.current.length !== tracks.length) reset(tracks, currentIndex)
    orderRef.current.append(newIndex)
  }

  return {
    reset,
    next,
    previous: () => orderRef.current.previous(),
    append,
    remove: (index: number) => orderRef.current.remove(index),
  }
}
