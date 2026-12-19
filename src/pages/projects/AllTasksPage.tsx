import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { DataTable } from '../../components/table/DataTable'
import { DynamicFormDialog } from '../../components/ui/DynamicFormDialog'
import { DynamicForm, validateFields } from '../../components/ui/DynamicForm'
import { EntityFilters } from '../../components/ui/EntityFilters'
import { ImportExportBar } from '../../components/ui/ImportExportBar'
import { Toolbar } from '../../components/ui/Toolbar'
import { buildColumnsFromConfig } from '../../components/table/configColumns'
import { Button } from '../../components/ui/Button'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useTableState } from '../../hooks/useTableState'
import { useTableActions } from '../../hooks/useTableActions'
import { useEntityFilters } from '../../hooks/useEntityFilters'
import { useNotification } from '../../components/ui/Notification'
import { DEFAULT_TASK_STATUSES, tasksApi, type TaskDto } from '../../api/projects'
import { toPage } from '../../api/crud'
import styles from './AllTasksPage.module.css'

const TYPE_ICONS: Record<string, string> = {
  Task: '☑',
  Bug: '🐛',
  Story: '📖',
  Feature: '💡',
  Objective: '🎯',
}

export function AllTasksPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { showSuccess, showError } = useNotification()
  const table = useTableState({ sortBy: 'number', sortDir: 'asc' }, 'all-tasks')
  const requestedStatuses = searchParams.getAll('status').filter(Boolean)
  const defaultFilters = { status: requestedStatuses.length ? requestedStatuses : DEFAULT_TASK_STATUSES }
  const { filters, setFilter, clearFilters } = useEntityFilters(defaultFilters)
  const [rows, setRows] = useState<TaskDto[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editItem, setEditItem] = useState<Partial<TaskDto>>({})
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  const columns = buildColumnsFromConfig<TaskDto>('Task', {
    name: {
      render: (row) => (
        <span className={styles.nameLink}>
          <span className={styles.typeIcon}>{TYPE_ICONS[row.type] ?? '☑'}</span>
          {row.name}
        </span>
      ),
    },
    status: { render: (row) => <StatusBadge value={row.status} /> },
    priority: { render: (row) => <StatusBadge value={row.priority} /> },
  })

  const load = () => {
    setLoading(true)
    tasksApi
      .getAll({ page: table.page, size: table.pageSize, sort: table.sortBy, direction: table.sortDir, search: table.search || undefined, ...filters })
      .then((res) => { const p = toPage(res.data); setRows(p.content); setTotal(p.totalElements) })
      .finally(() => setLoading(false))
  }

  const handleFilterChange = (key: string, value: string | string[] | undefined) => {
    table.setPage(0)
    setFilter(key, value)
  }

  const resetFilters = () => {
    table.setPage(0)
    clearFilters()
  }

  useEffect(load, [table.page, table.pageSize, table.sortBy, table.sortDir, table.search, JSON.stringify(filters)])

  const actions = useTableActions<TaskDto>({
    onDelete: async (selected) => { for (const r of selected) await tasksApi.delete(r.id) },
    onEdit: (item) => { setEditItem(item); setFormErrors({}); setDialogOpen(true) },
    onRefresh: load,
  })

  const handleSave = async () => {
    if (!editItem.id) return
    const errors = validateFields('Task', editItem as Record<string, unknown>)
    if (Object.keys(errors).length > 0) { setFormErrors(errors); return }
    try {
      await tasksApi.patchUpdate(editItem.id, editItem)
      showSuccess('Saved')
      setDialogOpen(false)
      load()
    } catch {
      showError('Failed to save task')
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <Button variant="ghost" size="sm" onClick={() => navigate('/projects')}>← Projects</Button>
        <h2>All Tasks</h2>
      </div>
      <Toolbar>
        <ImportExportBar
          exportUrl="/project-management/tasks/export"
          importUrl="/project-management/tasks/import"
          entityLabel="Tasks"
          onImportSuccess={load}
          filters={filters}
        />
        <EntityFilters
          entityName="Task"
          filters={filters}
          onFiltersChange={handleFilterChange}
          onClear={resetFilters}
        />
      </Toolbar>
      <DataTable
        tableId="all-tasks"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={loading}
        page={table.page}
        pageSize={table.pageSize}
        totalElements={total}
        onPageChange={table.setPage}
        onPageSizeChange={table.setPageSize}
        sortBy={table.sortBy}
        sortDir={table.sortDir}
        onSort={table.toggleSort}
        searchValue={table.search}
        onSearchChange={table.setSearch}
        actions={actions}
        onRowClick={(row) => navigate(`/projects/tasks/${row.id}`)}
      />

      <DynamicFormDialog
        open={dialogOpen}
        title="Edit Task"
        onClose={() => setDialogOpen(false)}
        onConfirm={handleSave}
        confirmLabel="Save"
      >
        <p style={{ color: 'var(--color-text-secondary)' }}>
          Change status from task details to record a reason in the discussion timeline.
        </p>
        <DynamicForm
          entityName="Task"
          mode="edit"
          values={editItem as Record<string, unknown>}
          onChange={(field, value) => setEditItem((s) => ({ ...s, [field]: value }))}
          errors={formErrors}
          skip={['status']}
        />
      </DynamicFormDialog>
    </div>
  )
}
