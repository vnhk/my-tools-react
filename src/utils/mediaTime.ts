const pad = (value: number) => String(Math.floor(value)).padStart(2, '0')

export function mediaTime(seconds = 0): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  return Math.floor(seconds / 60) + ':' + pad(seconds % 60)
}

export function videoTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 3600) return mediaTime(seconds)
  return Math.floor(seconds / 3600) + ':' + mediaTime(seconds % 3600).padStart(5, '0')
}
