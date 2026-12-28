import { useTaskTable } from './useTaskTable'
import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useNotification } from '../../components/ui/Notification'
import { DataTable } from '../../components/table/DataTable'
import { DynamicFormDialog } from '../../components/ui/DynamicFormDialog'
import { DynamicForm, validateFields } from '../../components/ui/DynamicForm'
import { InlineEditableField } from '../../components/ui/InlineEditableField'
import { Button } from '../../components/ui/Button'
import { TextArea } from '../../components/fields/TextArea'
import { EntityFilters } from '../../components/ui/EntityFilters'
import { useTableActions } from '../../hooks/useTableActions'
import {
  projectsApi, tasksApi,
  type ProjectDto, type ProjectStats, type TaskDto, type TaskCreateRequest,
  DEFAULT_TASK_STATUSES, PROJECT_STATUSES, TASK_PRIORITIES,
} from '../../api/projects'
import styles from './ProjectDetailsPage.module.css'

const DEFAULT_TASK: Partial<TaskCreateRequest> = {
  status: 'Open', type: 'Task', priority: 'Medium',
}

export function ProjectDetailsPage() {
  const { projectId } = useParams<{ projectId: string }>()
  const navigate = useNavigate()
  const { showSuccess, showError } = useNotification()
  const {
    table, filters, rows: tasks, total: taskTotal, loading: loadingTasks, reload: loadTasks,
    columns: taskColumns, handleFilterChange: handleTaskFilterChange, resetFilters: resetTaskFilters,
  } = useTaskTable(styles, projectId)

  const [project, setProject] = useState<ProjectDto | null>(null)
  const [stats, setStats] = useState<ProjectStats | null>(null)
  const [tasksVisible, setTasksVisible] = useState(true)

  const [editingDesc, setEditingDesc] = useState(false)
  const [descDraft, setDescDraft] = useState('')
  const [taskDialog, setTaskDialog] = useState(false)
  const [editTask, setEditTask] = useState<Partial<TaskDto & TaskCreateRequest>>(DEFAULT_TASK)
  const [taskErrors, setTaskErrors] = useState<Record<string, string>>({})

  const loadProject = () => {
    if (!projectId) return
    projectsApi.getById(projectId).then((r) => setProject(r.data)).catch(() => {})
    projectsApi.getStats(projectId).then((r) => setStats(r.data)).catch(() => {})
  }

  useEffect(() => { loadProject() }, [projectId])

  const patchProject = async (fields: Partial<ProjectDto>) => {
    if (!project) return
    await projectsApi.update(project.id, fields).catch(() => showError('Save failed'))
    loadProject()
  }

  const saveDesc = async () => {
    await patchProject({ description: descDraft })
    setEditingDesc(false)
  }

  const taskActions = useTableActions<TaskDto>({
    onDelete: async (selected) => { for (const t of selected) await tasksApi.delete(t.id) },
    onEdit: (item) => { setEditTask(item); setTaskErrors({}); setTaskDialog(true) },
    onRefresh: () => { loadTasks(); loadProject() },
  })

  const handleTaskSave = async () => {
    const mode = (editTask as TaskDto).id ? 'edit' : 'save'
    const errors = validateFields('Task', editTask as Record<string, unknown>, mode)
    if (Object.keys(errors).length > 0) { setTaskErrors(errors); return }
    try {
      if ((editTask as TaskDto).id) {
        await tasksApi.patchUpdate((editTask as TaskDto).id, editTask as Partial<TaskDto>)
      } else {
        if (!projectId) return
        await tasksApi.create({ ...(editTask as TaskCreateRequest), projectId })
      }
      showSuccess('Saved')
      setTaskDialog(false)
      loadTasks()
      loadProject()
    } catch {
      showError('Failed to save task')
    }
  }

  if (!project) return <div style={{ padding: 24, color: 'var(--color-text-secondary)' }}>Loading…</div>

  return (
    <div className={styles.page}>
      <Button variant="ghost" size="sm" onClick={() => navigate('/projects')}>← Projects</Button>

      <div className={styles.header}>
        <div className={styles.headerTop}>
          <span className={styles.projectNumber}>{project.number}</span>
          <h2 className={styles.projectName}>{project.name}</h2>
        </div>
        <div className={styles.inlineFields}>
          <InlineEditableField
            label="Status"
            value={project.status}
            fieldType="COMBOBOX"
            options={PROJECT_STATUSES}
            onSave={(v) => patchProject({ status: String(v ?? '') })}
          />
          <InlineEditableField
            label="Priority"
            value={project.priority}
            fieldType="COMBOBOX"
            options={TASK_PRIORITIES}
            onSave={(v) => patchProject({ priority: String(v ?? '') })}
          />
        </div>
      </div>

      {stats && (
        <div className={styles.statsRow}>
          {[
            { label: 'Total', value: stats.total },
            { label: 'Open', value: stats.open, status: 'Open' },
            { label: 'In Progress', value: stats.inProgress, status: 'In Progress' },
            { label: 'Testing', value: stats.testing, status: 'Testing' },
            { label: 'Done', value: stats.done, status: 'Done' },
            { label: 'Canceled', value: stats.canceled, status: 'Canceled' },
            { label: 'Overdue', value: stats.overdue, danger: true },
          ].map((s) => {
            const selectedStatuses = filters.status
            const selected = Boolean(s.status && Array.isArray(selectedStatuses) && selectedStatuses.length === 1 && selectedStatuses[0] === s.status)
            const className = `${styles.stat} ${s.status ? styles.statButton : ''} ${selected ? styles.statSelected : ''} ${s.danger && s.value > 0 ? styles.statOverdue : ''}`
            const content = <>
              <span className={styles.statValue}>{s.value}</span>
              <span className={styles.statLabel}>{s.label}</span>
            </>

            return s.status ? (
              <button
                key={s.label}
                type="button"
                className={className}
                aria-pressed={selected}
                onClick={() => {
                  handleTaskFilterChange('status', selected ? DEFAULT_TASK_STATUSES : [s.status])
                }}
                title={selected ? `Clear ${s.label} filter` : `Show ${s.label} tasks`}
              >
                {selected && <span className={styles.statSelectedMarker} aria-hidden="true">✓</span>}
                {content}
              </button>
            ) : (
              <div key={s.label} className={className}>{content}</div>
            )
          })}
        </div>
      )}

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>Description</span>
          {!editingDesc && (
            <Button variant="secondary" size="sm"
              onClick={() => { setDescDraft(project.description ?? ''); setEditingDesc(true) }}>
              Edit
            </Button>
          )}
        </div>
        {editingDesc ? (
          <>
            <TextArea
              value={descDraft}
              onChange={(e) => setDescDraft(e.target.value)}
            />
            <div className={styles.editorActions}>
              <Button variant="success" size="sm" onClick={saveDesc}>Save</Button>
              <Button variant="secondary" size="sm" onClick={() => setEditingDesc(false)}>Cancel</Button>
            </div>
          </>
        ) : project.description ? (
          <div className={styles.descView} dangerouslySetInnerHTML={{ __html: project.description }} />
        ) : (
          <div className={styles.descEmpty}>No description. Click Edit to add one.</div>
        )}
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>Tasks</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
            <EntityFilters entityName="Task" filters={filters} onFiltersChange={handleTaskFilterChange} onClear={resetTaskFilters} />
            <Button
              variant="secondary"
              size="sm"
              aria-expanded={tasksVisible}
              onClick={() => setTasksVisible((visible) => !visible)}
            >
              {tasksVisible ? 'Hide Tasks' : 'Show Tasks'}
            </Button>
          </div>
        </div>
        {tasksVisible && <DataTable
          tableId={`project-tasks-${projectId ?? 'unknown'}`}
          columns={taskColumns}
          rows={tasks}
          rowKey={(r) => r.id}
          loading={loadingTasks}
          {...table.tableProps}
          totalElements={taskTotal}
          actions={taskActions}
          onRowClick={(row) => navigate(`/projects/tasks/${row.id}`)}
          onAdd={() => { setEditTask({ ...DEFAULT_TASK }); setTaskErrors({}); setTaskDialog(true) }}
          addLabel="New Task"
        />}
      </div>

      <DynamicFormDialog
        open={taskDialog}
        title={(editTask as TaskDto).id ? 'Edit Task' : 'New Task'}
        onClose={() => setTaskDialog(false)}
        onConfirm={handleTaskSave}
        confirmLabel="Save"
      >
        {(editTask as TaskDto).id && (
          <p style={{ color: 'var(--color-text-secondary)' }}>
            Change status from task details to record a reason in the discussion timeline.
          </p>
        )}
        <DynamicForm
          entityName="Task"
          mode={(editTask as TaskDto).id ? 'edit' : 'save'}
          values={editTask as Record<string, unknown>}
          onChange={(field, value) => setEditTask((s) => ({ ...s, [field]: value }))}
          errors={taskErrors}
          skip={(editTask as TaskDto).id ? ['status'] : []}
        />
      </DynamicFormDialog>
    </div>
  )
}
