export async function identity() {
  const token = localStorage.getItem('token')
  if (!token || !crypto.subtle) return ''
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return 'fitness-session-' + Array.from(new Uint8Array(bytes)).join('-')
}
export async function prepareOffline(owner: string) {
  const key = await identity()
  if (key) localStorage.setItem(key, owner)
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    await navigator.serviceWorker.register('/fitness-worker.js')
    const worker = await navigator.serviceWorker.ready
    worker.active?.postMessage(
      [...document.querySelectorAll('script[src],link[rel=stylesheet],link[rel=modulepreload]')].map(
        (e) => e.getAttribute('src') || e.getAttribute('href'),
      ),
    )
  }
}
