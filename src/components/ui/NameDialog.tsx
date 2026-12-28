import { useState, type ReactNode } from 'react'
import { TextField } from '../fields/TextField'
import { DynamicFormDialog } from './DynamicFormDialog'

interface NameDialogProps {
  title: string
  label?: string
  placeholder?: string
  requiredMessage?: string
  extraLabel?: string
  extraPlaceholder?: string
  confirmLabel?: string
  children?: ReactNode
  onClose: () => void
  onSubmit: (name: string, extra?: string) => Promise<void>
}

// Mount only while open so that each new item starts with a fresh draft.
export function NameDialog({
  title, label = 'Name', placeholder, extraLabel, extraPlaceholder, children,
  requiredMessage = 'Name is required', confirmLabel = 'Create', onClose, onSubmit,
}: NameDialogProps) {
  const [name, setName] = useState('')
  const [extra, setExtra] = useState('')
  const [error, setError] = useState('')
  const submit = () => {
    if (!name.trim()) return setError(requiredMessage)
    return onSubmit(name.trim(), extra.trim() || undefined)
  }
  return <DynamicFormDialog open title={title} onClose={onClose} onConfirm={submit} confirmLabel={confirmLabel}>
    <div style={{ display: 'grid', gap: 'var(--space-md)' }}>
      <TextField autoFocus label={label} placeholder={placeholder} value={name} error={error}
        onChange={event => { setName(event.target.value); setError('') }}
        onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) void submit() }} />
      {extraLabel && <TextField label={extraLabel} value={extra} placeholder={extraPlaceholder}
        onChange={event => setExtra(event.target.value)} />}
      {children}
    </div>
  </DynamicFormDialog>
}
