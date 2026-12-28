import type { ReactNode } from 'react'
import type { createCrudApi } from '../../api/crud'
import type { Column } from '../../components/table/DataTable'
import { EntityList } from '../../components/table/EntityList'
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
  return <div className={styles.page}>
    <h2>{title}</h2>
    <EntityList<T> tableId={'interview-' + resource} entity={item} label={title} path={'/interview/' + resource}
      filterEntity={filterEntity ?? null} api={api} queryMode="pageOnly" columns={columns} initial={initial} warning={warning}>
      {(draft, change) => <div className={styles.form}>{children(draft, change)}</div>}
    </EntityList>
  </div>
}
