import { useState, useCallback, useEffect } from 'react'

interface TableState {
  page: number
  pageSize: number
  sortBy: string
  sortDir: 'asc' | 'desc'
  search: string
}

function loadPersistedState(storageKey: string): Partial<TableState> | null {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function savePersistedState(storageKey: string, state: Partial<TableState>) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state))
  } catch {
    // ignore quota errors
  }
}

export function useTableState(defaults?: Partial<TableState>, storageKey?: string) {
  const [state, setState] = useState<TableState>(() => {
    const persisted = storageKey ? loadPersistedState(storageKey) : null
    return {
      page: 0, sortBy: '', sortDir: 'asc', search: '', ...defaults,
      pageSize: persisted?.pageSize ?? defaults?.pageSize ?? 25,
    }
  })

  useEffect(() => {
    if (storageKey) savePersistedState(storageKey, { pageSize: state.pageSize })
  }, [storageKey, state.pageSize])

  const setPage = useCallback((page: number) => setState((s) => ({ ...s, page })), [])
  const setPageSize = useCallback((pageSize: number) => setState((s) => ({ ...s, page: 0, pageSize })), [])
  const setSearch = useCallback((search: string) => setState((s) => ({ ...s, page: 0, search })), [])
  const toggleSort = useCallback(
    (key: string) =>
      setState((s) => ({
        ...s,
        sortBy: key,
        sortDir: s.sortBy === key && s.sortDir === 'asc' ? 'desc' : 'asc',
      })),
    []
  )

  const pagingProps = {
    page: state.page, pageSize: state.pageSize, onPageChange: setPage, onPageSizeChange: setPageSize,
    sortBy: state.sortBy, sortDir: state.sortDir, onSort: toggleSort,
  }
  const tableProps = { ...pagingProps, searchValue: state.search, onSearchChange: setSearch }
  return { ...state, pagingProps, tableProps, setPage, setPageSize, setSearch, toggleSort }
}
