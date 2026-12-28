import { usePagedRows } from '../hooks/usePagedRows'
import { useNavigate } from 'react-router-dom'
import { DataTable } from '../components/table/DataTable'
import { useTableState } from '../hooks/useTableState'
import { asyncTasksApi } from '../api/asyncTasks'

const COLUMNS = [
  { key: 'status', header: 'Status', sortable: true },
  { key: 'message', header: 'Message' },
  { key: 'creationDate', header: 'Created', sortable: true },
  { key: 'modificationDate', header: 'Modified', sortable: true },
  { key: 'startDate', header: 'Started' },
  { key: 'endDate', header: 'Ended' },
  { key: 'timeoutInMin', header: 'Timeout (min)' },
]

export function AsyncTaskListPage() {
  const navigate = useNavigate()
  const table = useTableState({ sortBy: 'modificationDate', sortDir: 'desc' })
  const { rows, total, loading } = usePagedRows(asyncTasksApi.getAll, {
    page: table.page, size: table.pageSize, sort: table.sortBy,
    direction: table.sortDir, search: table.search || undefined,
  })

  return (
    <div>
      <h2>Async Tasks</h2>
      <DataTable
        tableId="async-tasks"
        columns={COLUMNS}
        rows={rows}
        rowKey={(r) => r.id}
        loading={loading}
        {...table.tableProps}
        totalElements={total}
        onRowClick={(row) => navigate(`/async/async-tasks/${row.id}`)}
      />
    </div>
  )
}
