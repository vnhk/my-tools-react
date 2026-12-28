import { createContext, useCallback, useContext, useMemo, useState, ReactNode } from 'react'
import { Button } from './Button'
import styles from './Notification.module.css'

type Variant = 'success' | 'error' | 'warning' | 'info'

interface Toast {
  id: number
  message: string
  variant: Variant
}

interface NotificationContextValue {
  showNotification: (msg: string, variant: Variant) => void
  showSuccess: (msg: string) => void
  showError: (msg: string) => void
  showWarning: (msg: string) => void
  showInfo: (msg: string) => void
}

const NotificationContext = createContext<NotificationContextValue | null>(null)

let counter = 0

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const add = useCallback((message: string, variant: Variant) => {
    const id = ++counter
    setToasts((prev) => [...prev, { id, message, variant }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4000)
  }, [])

  const dismiss = (id: number) => setToasts((prev) => prev.filter((t) => t.id !== id))

  const actions = useMemo<NotificationContextValue>(() => ({
    showNotification: add,
    showSuccess: msg => add(msg, 'success'),
    showError: msg => add(msg, 'error'),
    showWarning: msg => add(msg, 'warning'),
    showInfo: msg => add(msg, 'info'),
  }), [add])

  return (
    <NotificationContext.Provider value={actions}>
      {children}
      <div className={styles.container}>
        {toasts.map((t) => (
          <div key={t.id} className={`${styles.toast} ${styles[t.variant]}`}>
            <span role={t.variant === 'error' ? 'alert' : 'status'}>{t.message}</span>
            <Button size="sm" variant="ghost" aria-label="Dismiss notification" onClick={() => dismiss(t.id)}>✕</Button>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  )
}

export function useNotification(): NotificationContextValue {
  const ctx = useContext(NotificationContext)
  if (!ctx) throw new Error('useNotification must be used inside NotificationProvider')
  return ctx
}
