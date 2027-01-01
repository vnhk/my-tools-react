import { mediaTime, videoTime } from '../../../utils/mediaTime'

export function durationParts(seconds: number) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => n ? String(n) : '')
}

export function durationSeconds(parts: string[]) {
  if (!parts.every((n, i) => Number.isInteger(+n) && +n >= 0 && (i === 0 || +n < 60))) return NaN
  const seconds = +parts[0] * 3600 + +parts[1] * 60 + +parts[2]
  return Number.isSafeInteger(seconds) && seconds <= 2147483647 ? seconds : NaN
}

export function durationText(seconds: number) {
  const time = videoTime(seconds)
  return seconds >= 3600 ? time.padStart(8, '0') : '00:' + time.padStart(5, '0')
}

export const paceText = (seconds: number) => mediaTime(Math.round(seconds)) + ' min/km'

export function cardioRates({ km, seconds }: { km?: number; seconds: number }) {
  if (!km || km <= 0 || !Number.isFinite(km) || !(seconds > 0) || !Number.isFinite(seconds)) return
  return { speed: km * 3600 / seconds, pace: seconds / km }
}
