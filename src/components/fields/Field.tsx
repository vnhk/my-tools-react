import type { ReactNode } from 'react'
import styles from './Field.module.css'

export interface FieldProps {
  id?: string
  label?: string
  error?: string
}

export function Field({ id, label, error, markRequired, children }: FieldProps & {
  markRequired?: boolean
  children: (id?: string) => ReactNode
}) {
  const inputId = id ?? (label ? 'field-' + label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined)
  return <div className={styles.group}>
    {label && <label className={styles.label} htmlFor={inputId}>
      {label}{markRequired && <span className={styles.required}>*</span>}
    </label>}
    {children(inputId)}
    {error && <span className={styles.error}>{error}</span>}
  </div>
}
