import { useEffect, useRef, useState } from 'react'
import { Checkbox } from '../fields/Checkbox'
import { Button } from '../ui/Button'
import type { ColumnVisibilityOption } from '../../hooks/useColumnVisibility'
import styles from './ColumnVisibilityChooser.module.css'

interface ColumnVisibilityChooserProps {
  columns: ColumnVisibilityOption[]
  isVisible: (column: ColumnVisibilityOption) => boolean
  onToggle: (key: string) => void
  onReset?: () => void
  fields?: boolean
}

export function ColumnVisibilityChooser({ columns, isVisible, onToggle, onReset, fields = false }: ColumnVisibilityChooserProps) {
  const [open, setOpen] = useState(false)
  const visibleDataColumnCount = columns.filter(column => !column.required && isVisible(column)).length

  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const dismiss = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', dismiss)
    return () => document.removeEventListener('mousedown', dismiss)
  }, [open])

  return (
    <div className={styles.root} ref={root}>
      <Button
        size="sm"
        variant="secondary"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen(value => !value)}
      >
        {fields ? 'Fields' : 'Columns'}
        {fields && columns.length > 0 && ' (' + visibleDataColumnCount + '/' + columns.length + ')'}
      </Button>
      {open && (
        <div className={styles.panel} data-fields={fields} role="group" aria-label={fields ? "Visible fields" : "Visible columns"}>
          {onReset && <div className={styles.header}>
            <span>Visible columns</span>
            <Button size="sm" variant="ghost" onClick={onReset}>Reset</Button>
          </div>}
          <div className={styles.options}>
            {fields && !columns.length && <span>No JSON fields seen yet</span>}
            {columns.map(column => {
              const checked = isVisible(column)
              return (
                <Checkbox
                  key={column.key}
                  label={column.label}
                  checked={checked}
                  disabled={column.required || (!fields && checked && visibleDataColumnCount <= 1)}
                  onChange={() => onToggle(column.key)}
                />
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
