import {reportClientError, reportClientLog} from '../diagnostics/clientLogs'
import axios from 'axios'

const client = axios.create({
  baseURL: '/api',
  paramsSerializer: (params: Record<string, unknown>) => {
    const sp = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      if (Array.isArray(value)) {
        for (const v of value) {
          if (v !== undefined && v !== null && v !== '') sp.append(key, String(v))
        }
      } else if (value !== undefined && value !== null && value !== '') {
        sp.append(key, String(value))
      }
    }
    return sp.toString()
  },
})

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

const sessionChecks = new Map<string, Promise<unknown>>()

client.interceptors.response.use(
  (response) => {
    const method = response.config.method?.toUpperCase()
    if (method === 'POST' || method === 'PUT') {
      reportClientLog('api.mutation.succeeded', {
        method,
        url: response.config.url?.split(/[?#]/, 1)[0],
        status: response.status,
      }, 'DEBUG')
    }
    return response
  },
  async (error) => {
    if (!axios.isCancel(error)) {
      const responseData = error.response?.data
      const responseMessage = typeof responseData === 'string'
        ? responseData
        : responseData && typeof responseData === 'object'
          ? [responseData.message, responseData.error].find(value => typeof value === 'string')
          : undefined
      const status = error.response?.status
      reportClientError('api.request', {
        method: error.config?.method?.toUpperCase(),
        url: error.config?.url,
        status,
        code: error.code,
        message: error.message,
        responseMessage,
      }, status && status < 500 ? 'WARN' : 'ERROR')
    }
    const token = localStorage.getItem('token')
    const requestToken = error.config?.headers?.Authorization
    const url = error.config?.url
    // An old request must not invalidate a more recent login.
    if (error.response?.status === 401 && token && requestToken === `Bearer ${token}`) {
      if (url !== '/auth/me') {
        // A single endpoint rejecting a request does not prove the session is invalid.
        if (!url?.startsWith('/auth/')) {
          let check = sessionChecks.get(token)
          if (!check) {
            check = client.get('/auth/me', {timeout: 15000})
              .catch(() => undefined)
              .finally(() => sessionChecks.delete(token))
            sessionChecks.set(token, check)
          }
          await check
        }
        return Promise.reject(error)
      }
      localStorage.removeItem('token')
      // A stale/expired token sitting in localStorage makes AuthProvider's
      // initial me() call 401 on every load — including on /login-tv itself,
      // since AuthProvider wraps the whole app. Redirect to whichever login
      // screen this device actually uses, and never bounce away from a login
      // screen we're already on (that would kill an in-progress QR flow).
      const isTv = localStorage.getItem('isTv') === 'true'
      const loginPath = isTv ? '/login-tv' : '/login'
      if (window.location.pathname !== loginPath) {
        window.location.href = loginPath
      }
    }
    return Promise.reject(error)
  }
)

export default client
