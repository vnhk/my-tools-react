import { mediaTime, videoTime } from '../../../utils/mediaTime'

export function durationParts(seconds: number, pace = false) {
  const minutes = Math.floor(seconds / 60)
  const parts = pace ? [minutes, seconds % 60] : [Math.floor(minutes / 60), minutes % 60, seconds % 60]
  return parts.map(n => n ? String(n) : '')
}

export function durationSeconds(parts: string[]) {
  if (!parts.every((n, i) => Number.isInteger(+n) && +n >= 0 && (i === 0 || +n < 60))) return NaN
  const seconds = parts.reduce((total, part) => total * 60 + Number(part), 0)
  return Number.isSafeInteger(seconds) && seconds <= 2147483647 ? seconds : NaN
}

export function durationText(seconds: number) {
  const time = videoTime(seconds)
  return seconds >= 3600 ? time.padStart(8, '0') : '00:' + time.padStart(5, '0')
}

export function paceText(seconds: number, precise = false) {
  const rounded = precise ? Number(seconds.toFixed(2)) : Math.round(seconds)
  const fraction = String(rounded).split('.')[1]
  return mediaTime(rounded) + (fraction ? '.' + fraction : '') + ' min/km'
}

export function cardioRates({ km, seconds }: { km?: number; seconds: number }) {
  if (!km || km <= 0 || !Number.isFinite(km) || !(seconds > 0) || !Number.isFinite(seconds)) return
  return { speed: km * 3600 / seconds, pace: seconds / km }
}
