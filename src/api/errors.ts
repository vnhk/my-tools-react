import { isAxiosError } from 'axios'

export function responseMessage(data: unknown): string | undefined {
  if (typeof data === 'string') return data.trim() || undefined
  if (!data || typeof data !== 'object') return
  const body = data as Record<string, unknown>
  for (const value of [body.message, body.error]) {
    if (typeof value === 'string' && value.trim()) return value
  }
}

export function apiError(error: unknown, fallback: string) {
  const data = isAxiosError(error) ? error.response?.data : undefined
  // A proxy can return an entire HTML error page instead of the API's JSON response.
  return typeof data === 'object' ? responseMessage(data) ?? fallback : fallback
}
