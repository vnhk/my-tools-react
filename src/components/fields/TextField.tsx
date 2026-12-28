import { Field } from './Field'
import { InputHTMLAttributes } from 'react'
import styles from './Field.module.css'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

export function TextField({ label, error, className = '', id, ...props }: TextFieldProps) {
  return <Field id={id} label={label} error={error}>
    {inputId => <input id={inputId} className={`${styles.input} ${className}`} {...props} />}
  </Field>
}
