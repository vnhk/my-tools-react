import { useEffect, useState } from 'react'
import { TextField } from '../../../components/fields/TextField'
import { evaluateSnapshotExpression } from '../snapshotExpressions'
import styles from './ExpressionNumberField.module.css'

interface ExpressionNumberFieldProps {
  label: string
  value: number | string | null | undefined
  onChange: (value: number | string) => void
  hint?: string
}

export function ExpressionNumberField({ label, value, onChange, hint }: ExpressionNumberFieldProps) {
  const [draft, setDraft] = useState(value == null ? '' : String(value))
  const [error, setError] = useState('')

  useEffect(() => {
    setDraft(value == null ? '' : String(value))
  }, [value])

  const handleBlur = () => {
    try {
      const evaluated = evaluateSnapshotExpression(draft)
      setDraft(String(evaluated))
      setError('')
      onChange(evaluated)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Enter a valid arithmetic expression.')
    }
  }

  return (
    <div className={styles.field}>
      {hint && <p className={styles.hint}>{hint}</p>}
      <TextField
        label={label}
        value={draft}
        inputMode="decimal"
        error={error}
        onChange={(event) => {
          setDraft(event.target.value)
          setError('')
          onChange(event.target.value)
        }}
        onBlur={handleBlur}
      />
    </div>
  )
}
