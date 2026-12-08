type Level = 'DEBUG' | 'ERROR' | 'WARN'
interface ClientLog {level: Level; message: string; source: string; route: string; userAgent: string; deviceId: string; occurredAt: string}
const storageKey = 'pending-client-diagnostics'
const queue: ClientLog[] = []
const recent = new Map<string, number>()
let installed = false
let sending = false
let nextAttempt = 0
let failures = 0
let deviceId = ''
const rawConsoleWarn = console.warn.bind(console)

export function sanitizeDiagnostic(value: string): string {
    return value.replace(/Bearer\s+[^\s"']+/gi, 'Bearer [redacted]')
        .replace(/(token|authorization|password|secret)([=:\s]+)[^\s&,"']+/gi, '$1$2[redacted]')
        .replace(/(https?:\/\/[^\s?#"']+)[?#][^\s"']*/gi, '$1')
}
function persist() {
    try { sessionStorage.setItem(storageKey, JSON.stringify(queue)) } catch { /* Storage may be unavailable on TVs. */ }
}
export function reportClientLog(source: string, value: unknown, level: Level = 'ERROR') {
    let text: string
    if (value instanceof Error) text = `${value.name}: ${value.message}\n${value.stack ?? ''}`
    else if (typeof value === 'string') text = value
    else { try { text = JSON.stringify(value) ?? String(value) } catch { text = String(value) } }
    const message = sanitizeDiagnostic(text).slice(0, 3000)
    const key = `${source}:${message}`
    const now = Date.now()
    if (level !== 'DEBUG' && now - (recent.get(key) ?? 0) < 60_000) return
    if (recent.size >= 100) recent.delete(recent.keys().next().value!)
    recent.set(key, now)
    if (queue.length >= 50) queue.shift()
    queue.push({level, message, source: source.slice(0, 80), route: location.pathname.slice(0, 500),
        userAgent: navigator.userAgent.slice(0, 500), deviceId, occurredAt: new Date().toISOString()})
    persist()
    // Send immediately so short-lived pages and upload dialogs do not lose their diagnostics.
    void flush()
}
export function reportClientError(source: string, value: unknown, level: Exclude<Level, 'DEBUG'> = 'ERROR') {
    reportClientLog(source, value, level)
}
async function flush() {
    let token: string | null
    try { token = localStorage.getItem('token') } catch { return }
    if (sending || !token || !queue.length || Date.now() < nextAttempt || !navigator.onLine) return
    sending = true
    const batch = queue.splice(0, 10)
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)
    try {
        // Use fetch directly: diagnostic delivery must never trigger auth redirects or log itself.
        const response = await fetch('/api/client-logs', {method: 'POST', signal: controller.signal,
            headers: {'Content-Type': 'application/json', Authorization: `Bearer ${token}`}, body: JSON.stringify({entries: batch})})
        if (!response.ok) throw new Error(`Diagnostic delivery failed with HTTP ${response.status}`)
        failures = 0
    } catch (error) {
        rawConsoleWarn('Client diagnostic delivery failed; entries will be retried while this tab is open.', error)
        queue.unshift(...batch)
        queue.splice(50)
        failures++
        nextAttempt = Date.now() + Math.min(60_000, 10_000 * 2 ** Math.min(failures, 3))
    } finally {
        clearTimeout(timeout)
        sending = false
        persist()
    }
}
export function installClientDiagnostics() {
    if (installed) return
    installed = true
    try {
        deviceId = localStorage.getItem('diagnostic-device-id') ?? `device-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
        localStorage.setItem('diagnostic-device-id', deviceId)
        const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? '[]')
        if (Array.isArray(saved)) queue.push(...saved.filter(e => typeof e?.message === 'string' && typeof e?.source === 'string').slice(-50))
    } catch { /* Diagnostics must not prevent app startup. */ }
    window.addEventListener('error', event => reportClientError('window.error', event.error ?? event.message))
    window.addEventListener('unhandledrejection', event => reportClientError('unhandledrejection', event.reason))
    for (const level of ['error', 'warn'] as const) {
        const original = console[level].bind(console)
        console[level] = (...args: unknown[]) => {
            original(...args)
            reportClientError(`console.${level}`, args.map(arg => arg instanceof Error ? `${arg.name}: ${arg.message}` : typeof arg === 'string' ? arg : '[details omitted]').join(' '), level === 'error' ? 'ERROR' : 'WARN')
        }
    }
    window.addEventListener('online', () => { nextAttempt = 0; void flush() })
    setInterval(() => { void flush() }, 10_000)
}
