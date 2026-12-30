import { Link, type LinkProps } from 'react-router-dom'
import { ButtonHTMLAttributes, ReactNode, type Ref, useState } from 'react'
import styles from './Button.module.css'
import { useDialogOperation } from './DialogOperationContext'

type Variant = 'primary' | 'secondary' | 'danger' | 'success' | 'ghost'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  buttonRef?: Ref<HTMLButtonElement>
  variant?: Variant
  size?: Size
  icon?: ReactNode
  children?: ReactNode
}

function buttonClass(variant: Variant, size: Size, className: string) {
  return `${styles.btn} ${styles[variant]} ${styles[size]} ${className}`
}

export function ButtonLink({ className = '', ...props }: LinkProps) {
  return <Link {...props} className={buttonClass('secondary', 'md', `${styles.link} ${className}`)} />
}

export function Button({
  buttonRef,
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
      const finish = () => {
        setPending(false)
        dialogOperation?.setBusy(false)
      }
      Promise.resolve(result).then(finish, finish)
    }
  }

  return (
    <button
      ref={buttonRef}
      className={buttonClass(variant, size, className)}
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
