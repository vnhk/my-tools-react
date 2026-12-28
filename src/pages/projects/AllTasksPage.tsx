import { validateFields } from '../../api/entityConfig'
import { useTaskTable } from './useTaskTable'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DataTable } from '../../components/table/DataTable'
import { DynamicFormDialog } from '../../components/ui/DynamicFormDialog'
import { DynamicForm } from '../../components/ui/DynamicForm'
import { EntityFilters } from '../../components/ui/EntityFilters'
import { ImportExportBar } from '../../components/ui/ImportExportBar'
import { Toolbar } from '../../components/ui/Toolbar'
import { Button } from '../../components/ui/Button'
import { useTableActions } from '../../hooks/useTableActions'
import { useNotification } from '../../components/ui/Notification'
import { tasksApi, type TaskDto } from '../../api/projects'
import styles from './AllTasksPage.module.css'

export function AllTasksPage() {
  const navigate = useNavigate()
  const { showSuccess, showError } = useNotification()
  const { table, filters, rows, columns, loading, total, reload: load, handleFilterChange, resetFilters } = useTaskTable(styles)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editItem, setEditItem] = useState<Partial<TaskDto>>({})
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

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
        {...table.tableProps}
        totalElements={total}
        actions={actions}
        onRowClick={(row) => navigate(`/projects/tasks/${row.id}`)}
      />

      <DynamicFormDialog
        open={dialogOpen}
        title="Edit Task"
        onClose={() => setDialogOpen(false)}
        onConfirm={handleSave}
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
