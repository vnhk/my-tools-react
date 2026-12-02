import { ButtonHTMLAttributes, ReactNode, useState } from 'react'
import styles from './Button.module.css'
import { useDialogOperation } from './DialogOperationContext'

type Variant = 'primary' | 'secondary' | 'danger' | 'success' | 'ghost'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  icon?: ReactNode
  children?: ReactNode
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  children,
  className = '',
  disabled = false,
  onClick,
  ...props
}: ButtonProps) {
  const [pending, setPending] = useState(false)
  const dialogOperation = useDialogOperation()
  const busy = pending || Boolean(dialogOperation?.busy)

  const handleClick: ButtonHTMLAttributes<HTMLButtonElement>['onClick'] = (event) => {
    const result = onClick?.(event) as unknown
    if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
      setPending(true)
      dialogOperation?.setBusy(true)
      Promise.resolve(result).then(
        () => {
          setPending(false)
          dialogOperation?.setBusy(false)
        },
        () => {
          setPending(false)
          dialogOperation?.setBusy(false)
        },
      )
    }
  }

  return (
    <button
      className={`${styles.btn} ${styles[variant]} ${styles[size]} ${className}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={handleClick}
      {...props}
    >
      {busy && <span className={styles.spinner} role="status" aria-label="Loading" />}
      {icon && <span className={styles.icon}>{icon}</span>}
      {children}
    </button>
  )
}
