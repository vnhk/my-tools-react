import { validateFields } from '../../api/entityConfig'
import { useState, type ReactNode } from 'react'
import type { createCrudApi } from '../../api/crud'
import { useEntityFilters } from '../../hooks/useEntityFilters'
import { usePagedRows } from '../../hooks/usePagedRows'
import { useTableActions } from '../../hooks/useTableActions'
import { useTableState } from '../../hooks/useTableState'
import { DynamicForm } from '../ui/DynamicForm'
import { DynamicFormDialog } from '../ui/DynamicFormDialog'
import { EntityFilters } from '../ui/EntityFilters'
import { ImportExportBar } from '../ui/ImportExportBar'
import { useNotification } from '../ui/Notification'
import { Toolbar } from '../ui/Toolbar'
import { DataTable, type Column } from './DataTable'

interface EntityListProps<T> {
  tableId: string
  entity: string
  label: string
  path: string
  api: ReturnType<typeof createCrudApi<T>>
  columns: Column<T>[]
  initial: Partial<T>
  onOpen?: (item: T) => void
  queryMode?: 'server' | 'localSearch' | 'pageOnly'
  filterEntity?: string | null
  children?: (draft: Partial<T>, change: (patch: Partial<T>) => void) => ReactNode
  warning?: (draft: Partial<T>) => string | undefined
  validateByMode?: boolean
}

export function EntityList<T extends { id: string; name: string }>({
  tableId, entity, label, path, api, columns, initial, onOpen, queryMode = 'server', validateByMode,
  children, warning, filterEntity = entity,
}: EntityListProps<T>) {
  const { showSuccess, showError, showWarning } = useNotification()
  const table = useTableState({ sortBy: 'name' }, tableId)
  const { filters, setFilter, clearFilters } = useEntityFilters()
  const { rows, total, loading, failed, reload } = usePagedRows(api.getAll, {
    page: table.page, size: table.pageSize, ...(queryMode === 'pageOnly' ? {} : {
      sort: table.sortBy, direction: table.sortDir,
    }),
    search: queryMode === 'server' ? table.search || undefined : undefined, ...filters,
  })
  const [draft, setDraft] = useState<Partial<T> | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const mode = draft?.id ? 'edit' : 'save'
  const open = (item: Partial<T>) => { setErrors({}); setDraft(item) }
  const actions = useTableActions<T>({
    onEdit: open,
    onDelete: async selected => { for (const row of selected) await api.delete(row.id) },
    onRefresh: reload,
  })

  async function save() {
    if (!draft) return
    if (children && !draft.name?.trim()) return showError('Name is required')
    const message = warning?.(draft)
    if (message) return showWarning(message)
    const invalid = children ? {} : validateFields(entity, draft, validateByMode ? mode : undefined)
    if (Object.keys(invalid).length) { setErrors(invalid); return }
    try {
      if (draft.id) await api.update(draft.id, draft)
      else await api.create(draft)
      showSuccess('Saved')
      setDraft(null)
      reload()
    } catch { showError('Failed to save ' + entity.toLowerCase()) }
  }

  const visible = queryMode === 'localSearch' && table.search
    ? rows.filter(row => row.name?.toLowerCase().includes(table.search.toLowerCase()))
    : rows
  return <>
    <Toolbar>
      <ImportExportBar exportUrl={path + '/export'} importUrl={path + '/import'}
        entityLabel={label} onImportSuccess={reload} filters={filterEntity ? filters : undefined} />
      {filterEntity && <EntityFilters entityName={filterEntity} filters={filters} onFiltersChange={setFilter} onClear={clearFilters} />}
    </Toolbar>
    {failed && <p role="alert">Failed to load {label.toLowerCase()}</p>}
    <DataTable {...table.tableProps} tableId={tableId} columns={columns} rows={visible}
      rowKey={row => row.id} loading={loading} totalElements={total} actions={actions}
      onRowClick={onOpen ?? open} onAdd={() => open(initial)} addLabel={'New ' + entity} />
    <DynamicFormDialog open={!!draft} title={(draft?.id ? 'Edit ' : 'New ') + entity}
      onClose={() => setDraft(null)} onConfirm={save}>
      {children ? draft && children(draft, patch => setDraft(current => ({ ...current, ...patch }))) :
        <DynamicForm entityName={entity} mode={mode} values={draft} errors={errors}
        onChange={(field, value) => setDraft(current => current && ({ ...current, [field]: value }))} />}
    </DynamicFormDialog>
  </>
}
