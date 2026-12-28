import type { DeckNode } from './audioPlayerTypes'

export const CROSSFADE_SECONDS = 10

export function releaseAudio(audio: HTMLAudioElement) {
  audio.pause()
  if (audio.hasAttribute('src')) {
    audio.removeAttribute('src')
    audio.load()
  }
}

export function resetDeck(deck: DeckNode, time?: number) {
  if (time === undefined) return
  const volume = deck.gain?.gain
  const frequency = deck.filter?.frequency
  volume?.cancelScheduledValues(time)
  volume?.setValueAtTime(1, time)
  frequency?.cancelScheduledValues(time)
  frequency?.setValueAtTime(20, time)
}
