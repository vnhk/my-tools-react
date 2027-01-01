import { useId } from 'react'
import { TextField } from '../../../components/fields/TextField'
import { SelectField } from '../../../components/fields/SelectField'
export { Button } from '../../../components/ui/Button'
export function Field({
  label,
  value,
  on,
  type = 'text',
  disabled,
  step = 'any',
}: {
  label: string
  value: string | number
  on: (v: string) => void
  type?: string
  disabled?: boolean
  step?: string
}) {
  return (
    <TextField
      id={useId()}
      label={label}
      type={type}
      value={value}
      inputMode={type === 'number' ? 'decimal' : undefined}
      disabled={disabled}
      step={step}
      onChange={(e) => on(e.target.value)}
    />
  )
}
export function Pick({
  label,
  value,
  on,
  options,
}: {
  label: string
  value: string
  on: (v: string) => void
  options: (string | { value: string; label: string })[]
}) {
  return (
    <SelectField
      id={useId()}
      label={label}
      value={value}
      options={options.map((value) => (typeof value === 'string' ? { value, label: value } : value))}
      onChange={(e) => on(e.target.value)}
    />
  )
}
