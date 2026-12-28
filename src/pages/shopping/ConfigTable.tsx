import { useState, type ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import { ColumnVisibilityChooser } from '../../components/table/ColumnVisibilityChooser'
import { DynamicFormDialog } from '../../components/ui/DynamicFormDialog'
import { useNotification } from '../../components/ui/Notification'
import { useColumnVisibility, type ColumnVisibilityOption } from '../../hooks/useColumnVisibility'
import { usePagedRows } from '../../hooks/usePagedRows'
import styles from './shopping.module.css'

interface ConfigTableProps<T> {
  tableId: string
  label: string
  empty: string
  initial: T
  columns: (ColumnVisibilityOption & { render: (row: T) => ReactNode })[]
  load: () => Promise<{ data: T[] }>
  create: (form: T) => Promise<unknown>
  update: (id: number, form: T) => Promise<unknown>
  remove: (id: number) => Promise<unknown>
  validate: (form: T) => string | undefined
  filter?: ReactNode
  children: (form: T, change: (patch: Partial<T>) => void) => ReactNode
}

export function ConfigTable<T extends { id?: number }>({
  tableId, columns, label, empty, initial, load, create, update, remove, validate, filter, children,
}: ConfigTableProps<T>) {
  const { showSuccess, showError } = useNotification()
  const { rows, reload, failed } = usePagedRows(load, {})
  const [form, setForm] = useState<T | null>(null)
  const options = [...columns, { key: 'actions', label: 'Actions', required: true }]
  const visibility = useColumnVisibility(tableId, options)
  const visible = columns.filter(visibility.isVisible)

  async function save() {
    if (!form) return
    const issue = validate(form)
    if (issue) return showError(issue)
    try {
      if (form.id) await update(form.id, form)
      else await create(form)
      showSuccess('Saved')
      setForm(null)
      reload()
    } catch { showError('Failed to save') }
  }

  async function discard(id?: number) {
    if (id == null || !confirm('Delete this ' + label.toLowerCase() + '?')) return
    try {
      await remove(id)
      showSuccess('Deleted')
      reload()
    } catch { showError('Failed to delete') }
  }

  return <div className={styles.page}>
    <div className={styles.toolbar}>
      {filter}
      <Button variant="primary" size="sm" onClick={() => setForm(initial)}>+ New {label}</Button>
      <ColumnVisibilityChooser columns={options} isVisible={visibility.isVisible}
        onToggle={visibility.toggle} onReset={visibility.reset} />
    </div>
    <div className={styles.tableWrapper}>
      <table className={styles.table}>
        <thead><tr>{visible.map(col => <th key={col.key}>{col.label}</th>)}<th aria-label="Actions" /></tr></thead>
        <tbody>
          {!rows.length && <tr><td colSpan={visible.length + 1}>{failed ? 'Failed to load data' : empty}</td></tr>}
          {rows.map(row => <tr key={row.id}>
            {visible.map(col => <td key={col.key}>{col.render(row)}</td>)}
            <td><div style={{ display: 'flex', gap: 6 }}>
              <Button variant="ghost" size="sm" onClick={() => setForm(row)}>Edit</Button>
              <Button variant="danger" size="sm" onClick={() => discard(row.id)}>Delete</Button>
            </div></td>
          </tr>)}
        </tbody>
      </table>
    </div>
    <DynamicFormDialog open={!!form} title={(form?.id ? 'Edit ' : 'New ') + label}
      onClose={() => setForm(null)} onConfirm={save}>
      <div className={styles.formGroup}>
        {form && children(form, patch => setForm(current => current && ({ ...current, ...patch })))}
      </div>
    </DynamicFormDialog>
  </div>
}
