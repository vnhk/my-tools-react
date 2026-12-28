import { useState, type ComponentProps } from 'react'
import { usePagedRows } from '../../hooks/usePagedRows'
import { useTableActions } from '../../hooks/useTableActions'
import { useTableState } from '../../hooks/useTableState'
import { useNotification } from '../ui/Notification'
import { NameDialog } from '../ui/NameDialog'
import { DataTable, type Column } from './DataTable'

interface NamedItemListProps<T> {
  tableId: string
  columns: Column<T>[]
  list: () => Promise<{ data: T[] }>
  remove: (id: string) => Promise<unknown>
  create: (name: string, extra?: string) => Promise<{ data: T }>
  onOpen?: (item: T) => void
  success: string
  failure: string
  dialog: Omit<ComponentProps<typeof NameDialog>, 'onClose' | 'onSubmit'>
}

export function NamedItemList<T extends { id: string }>({
  tableId, columns, list, remove, create, onOpen, success, failure, dialog,
}: NamedItemListProps<T>) {
  const { showSuccess, showError } = useNotification()
  const [open, setOpen] = useState(false)
  const table = useTableState({ sortBy: columns[0].key }, tableId)
  const { rows, loading, reload, failed } = usePagedRows(list, {})
  const actions = useTableActions<T>({
    onDelete: async selected => { for (const row of selected) await remove(row.id) },
    onRefresh: reload,
  })

  async function submit(name: string, extra?: string) {
    try {
      const result = await create(name, extra)
      showSuccess(success)
      setOpen(false)
      if (onOpen) onOpen(result.data)
      else reload()
    } catch { showError(failure) }
  }

  return <>
    {failed && <p role="alert">Failed to load {tableId}</p>}
    <DataTable {...table.tableProps} tableId={tableId} columns={columns} rows={rows}
      rowKey={row => row.id} loading={loading} totalElements={rows.length}
      actions={actions} onAdd={() => setOpen(true)} addLabel={dialog.title} onRowClick={onOpen} />
    {open && <NameDialog {...dialog} onClose={() => setOpen(false)} onSubmit={submit} />}
  </>
}
