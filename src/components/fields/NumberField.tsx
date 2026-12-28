import { Field } from './Field'
import React, { InputHTMLAttributes, useEffect, useState } from 'react'
import styles from './Field.module.css'

interface NumberFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  label?: string
  error?: string
  value?: number | string | null
  onChange?: (value: number | '') => void
}

export function NumberField({
  label,
  error,
  value,
  onChange,
  className = '',
  onBlur,
  id,
  ...props
}: NumberFieldProps) {
  const [text, setText] = useState<string>(() => (value != null && value !== '' ? String(value) : ''))

  useEffect(() => {
    setText((prev) => {
      if (value == null || value === '') {
        return prev === '-' || prev === '.' ? prev : ''
      }
      const parsed = Number(prev)
      if (prev === '' || isNaN(parsed) || Number(value) !== parsed) {
        return String(value)
      }
      return prev
    })
  }, [value])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(',', '.')

    const allowNegative = props.min === undefined || Number(props.min) < 0
    const regex = allowNegative ? /^-?\d*\.?\d*$/ : /^\d*\.?\d*$/

    if (val === '' || regex.test(val)) {
      setText(val)
      if (val === '' || val === '-' || val === '.' || val === '-.') {
        onChange?.('')
      } else {
        const num = Number(val)
        if (!isNaN(num)) {
          onChange?.(num)
        }
      }
    }
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (text === '-' || text === '.' || text === '-.') {
      setText('')
      onChange?.('')
    } else if (text.endsWith('.')) {
      const trimmed = text.slice(0, -1)
      setText(trimmed)
    }
    onBlur?.(e)
  }

  return <Field id={id} label={label} error={error} markRequired={props.required}>
    {inputId => <input
        id={inputId}
        type="text"
        inputMode="decimal"
        className={`${styles.input} ${className}`}
        value={text}
        onChange={handleChange}
        onBlur={handleBlur}
        {...props}
      />}
  </Field>
}
