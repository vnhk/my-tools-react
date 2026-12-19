import { ReactNode, useEffect, useState } from 'react'
import { Button } from '../ui/Button'
import { CustomSelect } from '../fields/CustomSelect'
import { ColumnVisibilityChooser } from './ColumnVisibilityChooser'
import { useColumnVisibility, type ColumnVisibilityOption } from '../../hooks/useColumnVisibility'
import styles from './DataTable.module.css'

export interface Column<T> {
  key: string
  header: string
  render?: (row: T) => ReactNode
  sortable?: boolean
  width?: string
  visibleByDefault?: boolean
  required?: boolean
}

export interface TableAction<T> {
  label: string
  icon?: ReactNode
  variant?: 'primary' | 'secondary' | 'danger' | 'success'
  onClick: (selectedRows: T[]) => void
  requiresSelection?: boolean
}

interface DataTableProps<T> {
  tableId: string
  columns: Column<T>[]
  rows: T[]
  pinnedRows?: T[]
  rowKey: (row: T) => string
  actions?: TableAction<T>[]
  onRowClick?: (row: T) => void
  loading?: boolean
  // pagination
  page?: number
  pageSize?: number
  totalElements?: number
  onPageChange?: (page: number) => void
  onPageSizeChange?: (size: number) => void
  // sort
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  onSort?: (key: string) => void
  // search
  searchValue?: string
  onSearchChange?: (v: string) => void
  searchPlaceholder?: string
  // add button
  onAdd?: () => void
  addLabel?: string
}

const PAGE_SIZES = [10, 25, 50, 100]

export function DataTable<T>({
  tableId,
  columns,
  rows: rowsProp,
  pinnedRows = [],
  rowKey,
  actions = [],
  onRowClick,
  loading = false,
  page = 0,
  pageSize = 25,
  totalElements,
  onPageChange,
  onPageSizeChange,
  sortBy,
  sortDir,
  onSort,
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search…',
  onAdd,
  addLabel = 'Add',
}: DataTableProps<T>) {
  const rows = Array.isArray(rowsProp) ? rowsProp : []
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const visibilityOptions: ColumnVisibilityOption[] = columns.map(column => ({
    key: column.key,
    label: column.header,
    visibleByDefault: column.visibleByDefault,
    required: column.required,
  }))
  const columnVisibility = useColumnVisibility(tableId, visibilityOptions)
  const visibleColumns = columns.filter((_, index) => columnVisibility.isVisible(visibilityOptions[index]))

  const toggleAll = () => {
    if (selected.size === rows.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(rows.map(rowKey)))
    }
  }

  const toggleRow = (id: string) => {
    const next = new Set(selected)
    next.has(id) ? next.delete(id) : next.add(id)
    setSelected(next)
  }

  const selectedRows = rows.filter((r) => selected.has(rowKey(r)))
  const totalPages = totalElements != null ? Math.ceil(totalElements / pageSize) : undefined

  // A page that ends up with no rows (new search/filter with fewer matches,
  // page size increase, etc.) would otherwise strand the user on a blank
  // "page 2 of 1"-looking view — bounce back to page 1 instead. Applies to
  // every table using DataTable, not just whichever page triggered it.
  useEffect(() => {
    if (!loading && rows.length === 0 && page > 0 && onPageChange) {
      onPageChange(0)
    }
  }, [loading, rows.length, page, onPageChange])

  return (
    <div className={styles.wrapper}>
      {/* Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          {onSearchChange && (
            <input
              className={styles.search}
              placeholder={searchPlaceholder}
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          )}
        </div>
        <div className={styles.toolbarRight}>
          <ColumnVisibilityChooser
            columns={visibilityOptions}
            isVisible={columnVisibility.isVisible}
            onToggle={columnVisibility.toggle}
            onReset={columnVisibility.reset}
          />
          {actions
            .filter((a) => !a.requiresSelection || selected.size > 0)
            .map((a) => (
              <Button
                key={a.label}
                variant={a.variant ?? 'secondary'}
                size="sm"
                icon={a.icon}
                onClick={() => a.onClick(selectedRows)}
              >
                {a.label}
              </Button>
            ))}
          {onAdd && (
            <Button variant="primary" size="sm" onClick={onAdd}>
              + {addLabel}
            </Button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.checkCell}>
                <input
                  type="checkbox"
                  checked={rows.length > 0 && selected.size === rows.length}
                  onChange={toggleAll}
                />
              </th>
              {visibleColumns.map((col) => (
                <th
                  key={col.key}
                  style={{ width: col.width }}
                  className={col.sortable ? styles.sortable : ''}
                  onClick={() => col.sortable && onSort?.(col.key)}
                >
                  {col.header}
                  {sortBy === col.key && (
                    <span className={styles.sortIcon}>{sortDir === 'asc' ? ' ↑' : ' ↓'}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pinnedRows.map((row) => {
              const id = rowKey(row)
              return (
                <tr key={`pinned-${id}`} className={styles.pinnedRow}>
                  <td className={styles.checkCell} aria-hidden="true" />
                  {visibleColumns.map((col) => (
                    <td key={col.key} style={col.width ? { width: col.width, maxWidth: col.width } : undefined}>
                      {col.render ? col.render(row) : String((row as Record<string, unknown>)[col.key] ?? '')}
                    </td>
                  ))}
                </tr>
              )
            })}
            {loading ? (
              <tr>
                      <td colSpan={visibleColumns.length + 1} className={styles.empty}>Loading…</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={visibleColumns.length + 1} className={styles.empty}>No data</td>
              </tr>
            ) : (
              rows.map((row) => {
                const id = rowKey(row)
                return (
                  <tr
                    key={id}
                    className={`${styles.row} ${selected.has(id) ? styles.selectedRow : ''} ${onRowClick ? styles.clickable : ''}`}
                    onClick={() => onRowClick?.(row)}
                  >
                    <td className={styles.checkCell} onClick={(e) => { e.stopPropagation(); toggleRow(id) }}>
                      <input type="checkbox" checked={selected.has(id)} onChange={() => toggleRow(id)} />
                    </td>
                    {visibleColumns.map((col) => (
                      <td key={col.key} style={col.width ? { width: col.width, maxWidth: col.width } : undefined}>
                        {col.render ? col.render(row) : String((row as Record<string, unknown>)[col.key] ?? '')}
                      </td>
                    ))}
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      {(onPageChange || onPageSizeChange) && (
        <div className={styles.footer}>
          <div className={styles.footerLeft}>
            {selected.size > 0 && (
              <span className={styles.selectionInfo}>{selected.size} selected</span>
            )}
            {totalElements != null && (
              <span className={styles.totalInfo}>{totalElements} total</span>
            )}
          </div>
          <div className={styles.footerRight}>
            {onPageSizeChange && (
              <CustomSelect
                size="sm"
                placement="top"
                className={styles.pageSizeSelect}
                options={PAGE_SIZES.map((s) => ({ value: String(s), label: `${s} / page` }))}
                value={String(pageSize)}
                onChange={(v) => onPageSizeChange(Number(v))}
              />
            )}
            {onPageChange && totalPages != null && (
              <>
                <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => onPageChange(page - 1)}>‹</Button>
                {totalPages > 1 ? (
                  <CustomSelect
                    size="sm"
                    placement="top"
                    className={styles.pageJumpSelect}
                    options={Array.from({ length: totalPages }, (_, i) => ({
                      value: i,
                      label: `${i + 1} / ${totalPages}`,
                    }))}
                    value={page}
                    onChange={(v) => onPageChange(Number(v))}
                  />
                ) : (
                  <span className={styles.pageInfo}>{page + 1} / {totalPages}</span>
                )}
                <Button size="sm" variant="ghost" disabled={page >= totalPages - 1} onClick={() => onPageChange(page + 1)}>›</Button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Floating toolbar for selected items */}
      {selected.size > 0 && actions.some((a) => a.requiresSelection) && (
        <div className={styles.floatingToolbar}>
          <span className={styles.floatingCount}>{selected.size}</span>
          {actions
            .filter((a) => a.requiresSelection)
            .map((a) => (
              <Button
                key={a.label}
                variant={a.variant ?? 'secondary'}
                size="sm"
                icon={a.icon}
                onClick={() => { a.onClick(selectedRows); setSelected(new Set()) }}
              >
                {a.label}
              </Button>
            ))}
        </div>
      )}
    </div>
  )
}
