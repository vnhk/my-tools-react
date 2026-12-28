import { useSearchParams } from 'react-router-dom'
import { buildColumnsFromConfig } from '../../components/table/configColumns'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useTableState } from '../../hooks/useTableState'
import { useEntityFilters } from '../../hooks/useEntityFilters'
import { usePagedRows } from '../../hooks/usePagedRows'
import { DEFAULT_TASK_STATUSES, tasksApi, type TaskDto } from '../../api/projects'

const TYPE_ICONS: Record<string, string> = {
  Task: '☑',
  Bug: '🐛',
  Story: '📖',
  Feature: '💡',
  Objective: '🎯',
}

export function useTaskTable(styles: Record<string, string>, projectId?: string) {
  const [searchParams] = useSearchParams()
  const table = useTableState({ sortBy: 'number' }, projectId ? 'project-tasks-' + projectId : 'all-tasks')
  const requestedStatuses = searchParams.getAll('status').filter(Boolean)
  const defaultFilters = { status: requestedStatuses.length ? requestedStatuses : DEFAULT_TASK_STATUSES }
  const { filters, setFilter, clearFilters } = useEntityFilters(defaultFilters)
  const result = usePagedRows(tasksApi.getAll, {
    projectId, page: table.page, size: table.pageSize, sort: table.sortBy,
    direction: table.sortDir, search: table.search || undefined, ...filters,
  })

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

  const handleFilterChange = (key: string, value: string | string[] | undefined) => {
    table.setPage(0)
    setFilter(key, value)
  }

  const resetFilters = () => {
    table.setPage(0)
    clearFilters()
  }

  return { ...result, columns, table, filters, handleFilterChange, resetFilters }
}
