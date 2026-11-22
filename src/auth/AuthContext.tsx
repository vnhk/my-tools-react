import { createContext, useContext, useEffect, useState, useCallback, useRef, ReactNode } from 'react'
import {isAxiosError} from 'axios'
import { me, logout as apiLogout } from '../api/auth'

interface User {
  id: string
  username: string
  role: string
}

interface AuthContextValue {
  user: User | null
  loading: boolean
  connectionError: boolean
  retryConnection: () => void
  setUser: (user: User | null) => void
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const [connectionError, setConnectionError] = useState(false)
  const requestId = useRef(0)

  const retryConnection = useCallback(async () => {
    const currentRequest = ++requestId.current
    const token = localStorage.getItem('token')
    setConnectionError(false)
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const response = await me()
      if (currentRequest === requestId.current && localStorage.getItem('token') === token) {
        setUser(response.data)
      }
    } catch (error) {
      if (currentRequest !== requestId.current) return
      const currentToken = localStorage.getItem('token')
      if (currentToken && currentToken !== token) return
      if (isAxiosError(error) && error.response?.status === 401) {
        // Only a rejected session check invalidates authentication.
        if (currentToken === token) localStorage.removeItem('token')
        setUser(null)
      } else if (currentToken === token) {
        // TLS failures, offline connections, and server errors do not invalidate the token.
        setConnectionError(true)
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void retryConnection()
    return () => { requestId.current++ }
  }, [retryConnection])

  const logout = async () => {
    requestId.current++
    setConnectionError(false)
    setLoading(false)
    await apiLogout().catch(() => {})
    localStorage.removeItem('token')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, connectionError, retryConnection, setUser, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
