import { useState } from 'react'
import { Checkbox } from '../fields/Checkbox'
import { Button } from '../ui/Button'
import type { ColumnVisibilityOption } from '../../hooks/useColumnVisibility'
import styles from './ColumnVisibilityChooser.module.css'

interface ColumnVisibilityChooserProps {
  columns: ColumnVisibilityOption[]
  isVisible: (column: ColumnVisibilityOption) => boolean
  onToggle: (key: string) => void
  onReset: () => void
}

export function ColumnVisibilityChooser({ columns, isVisible, onToggle, onReset }: ColumnVisibilityChooserProps) {
  const [open, setOpen] = useState(false)
  const visibleDataColumnCount = columns.filter(column => !column.required && isVisible(column)).length

  return (
    <div className={styles.root}>
      <Button
        size="sm"
        variant="secondary"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen(value => !value)}
      >
        Columns
      </Button>
      {open && (
        <div className={styles.panel} role="group" aria-label="Visible columns">
          <div className={styles.header}>
            <span>Visible columns</span>
            <Button size="sm" variant="ghost" onClick={onReset}>Reset</Button>
          </div>
          <div className={styles.options}>
            {columns.map(column => {
              const checked = isVisible(column)
              return (
                <Checkbox
                  key={column.key}
                  label={column.label}
                  checked={checked}
                  disabled={column.required || (checked && visibleDataColumnCount <= 1)}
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
