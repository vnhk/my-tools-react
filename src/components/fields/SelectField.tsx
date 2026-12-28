import { Field } from './Field'
import {CustomSelect} from './CustomSelect'

interface Option {
    value: string | number
    label: string
}

interface SelectFieldProps {
    label?: string
    error?: string
    options: Option[]
    placeholder?: string | number
    value?: string | number
    onChange?: (e: { target: { value: string } }) => void
    required?: boolean
    disabled?: boolean
    className?: string
    id?: string
}

export function SelectField({
  label, error, options, placeholder, value, onChange, required, disabled, className = '', id,
}: SelectFieldProps) {
  return <Field id={id} label={label} error={error} markRequired={required}>
    {fieldId => <CustomSelect
      id={fieldId}
      options={placeholder ? [{value: '', label: String(placeholder)}, ...options] : options}
      value={value ?? ''}
      onChange={v => onChange?.({target: {value: v}})}
      placeholder={placeholder}
      disabled={disabled}
      className={className}
    />}
  </Field>
}
