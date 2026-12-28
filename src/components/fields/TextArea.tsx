import { Field } from './Field'
import { TextareaHTMLAttributes } from 'react'
import styles from './Field.module.css'

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
}

export function TextArea({ label, error, className = '', id, ...props }: TextAreaProps) {
  return <Field id={id} label={label} error={error}>
    {inputId => <textarea id={inputId} className={`${styles.textarea} ${className}`} {...props} />}
  </Field>
}
