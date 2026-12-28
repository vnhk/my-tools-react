import { useState, type ReactNode } from 'react'
import { DataTable, type Column } from '../../components/table/DataTable'
import { DynamicFormDialog } from '../../components/ui/DynamicFormDialog'
import { EntityFilters } from '../../components/ui/EntityFilters'
import { ImportExportBar } from '../../components/ui/ImportExportBar'
import { Toolbar } from '../../components/ui/Toolbar'
import { useTableActions } from '../../hooks/useTableActions'
import { useTableState } from '../../hooks/useTableState'
import { useEntityFilters } from '../../hooks/useEntityFilters'
import { usePagedRows } from '../../hooks/usePagedRows'
import { useNotification } from '../../components/ui/Notification'
import type { createCrudApi } from '../../api/crud'
import styles from './QuestionListPage.module.css'

interface InterviewListProps<T> {
  resource: string
  title: string
  item: string
  filterEntity?: string
  api: ReturnType<typeof createCrudApi<T>>
  columns: Column<T>[]
  initial: Partial<T>
  warning?: (draft: Partial<T>) => string | undefined
  children: (draft: Partial<T>, change: (patch: Partial<T>) => void) => ReactNode
}

export function InterviewList<T extends { id: string; name: string }>({
  resource, title, item, filterEntity, api, columns, initial, warning, children,
}: InterviewListProps<T>) {
  const { showSuccess, showError, showWarning } = useNotification()
  const tableId = 'interview-' + resource
  const path = '/interview/' + resource
  const table = useTableState({ sortBy: 'name' }, tableId)
  const { filters, setFilter, clearFilters } = useEntityFilters()
  const { rows, total, loading, failed, reload } = usePagedRows(api.getAll, {
    page: table.page, size: table.pageSize, ...filters,
  })
  const [draft, setDraft] = useState<Partial<T> | null>(null)
  const actions = useTableActions<T>({
    onDelete: async selected => { for (const row of selected) await api.delete(row.id) },
    onEdit: setDraft, onRefresh: reload,
  })

  async function save() {
    if (!draft?.name?.trim()) return showError('Name is required')
    const message = warning?.(draft)
    if (message) return showWarning(message)
    try {
      if (draft.id) await api.update(draft.id, draft)
      else await api.create(draft)
      showSuccess('Saved')
      setDraft(null)
      reload()
    } catch { showError('Failed to save ' + item.toLowerCase()) }
  }

  return <div className={styles.page}>
    <h2>{title}</h2>
    <Toolbar>
      <ImportExportBar exportUrl={path + '/export'} importUrl={path + '/import'}
        entityLabel={title} onImportSuccess={reload} filters={filterEntity ? filters : undefined} />
      {filterEntity && <EntityFilters entityName={filterEntity} filters={filters}
        onFiltersChange={setFilter} onClear={clearFilters} />}
    </Toolbar>
    {failed && <p role="alert">Failed to load {title.toLowerCase()}</p>}
    <DataTable<T> {...table.tableProps} tableId={tableId} columns={columns} rows={rows}
      rowKey={row => row.id} loading={loading} totalElements={total} actions={actions}
      onRowClick={setDraft} onAdd={() => setDraft(initial)} addLabel={'New ' + item} />
    <DynamicFormDialog open={!!draft} title={(draft?.id ? 'Edit ' : 'New ') + item}
      onClose={() => setDraft(null)} onConfirm={save}>
      <div className={styles.form}>
        {draft && children(draft, patch => setDraft(current => ({ ...current, ...patch })))}
      </div>
    </DynamicFormDialog>
  </div>
}
