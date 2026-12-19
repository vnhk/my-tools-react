import { useCallback, useEffect, useMemo, useState } from 'react'

export interface ColumnVisibilityOption {
  key: string
  label: string
  visibleByDefault?: boolean
  required?: boolean
}

interface PersistedVisibility {
  storageKey: string
  values: Record<string, boolean>
}

function readVisibility(storageKey: string): Record<string, boolean> {
  try {
    const stored = localStorage.getItem(storageKey)
    const parsed: unknown = stored ? JSON.parse(stored) : {}
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean'),
    )
  } catch {
    return {}
  }
}

export function useColumnVisibility(tableId: string, columns: ColumnVisibilityOption[]) {
  const storageKey = `table-column-visibility:${tableId}`
  const [persisted, setPersisted] = useState<PersistedVisibility>(() => ({
    storageKey,
    values: readVisibility(storageKey),
  }))
  const values = persisted.storageKey === storageKey ? persisted.values : readVisibility(storageKey)
  const columnSignature = useMemo(() => columns.map(column => column.key).join('|'), [columns])
  const visibleDataColumnCount = columns.reduce((count, column) =>
    count + (!column.required && (values[column.key] ?? column.visibleByDefault ?? true) ? 1 : 0), 0)

  useEffect(() => {
    if (persisted.storageKey !== storageKey) {
      setPersisted({ storageKey, values: readVisibility(storageKey) })
      return
    }
    try {
      if (Object.keys(persisted.values).length === 0) localStorage.removeItem(storageKey)
      else localStorage.setItem(storageKey, JSON.stringify(persisted.values))
    } catch {
      // Keep the table usable when browser storage is unavailable.
    }
  }, [storageKey, persisted])

  useEffect(() => {
    const firstDataColumn = columns.find(column => !column.required)
    if (visibleDataColumnCount === 0 && firstDataColumn && persisted.storageKey === storageKey) {
      setPersisted({
        storageKey,
        values: { ...values, [firstDataColumn.key]: true },
      })
    }
  }, [columns, persisted.storageKey, storageKey, values, visibleDataColumnCount])

  const isVisible = useCallback((column: ColumnVisibilityOption) =>
    column.required || (values[column.key] ?? column.visibleByDefault ?? true), [values, columnSignature])

  const toggle = useCallback((key: string) => {
    const column = columns.find(item => item.key === key)
    if (!column || column.required) return
    const currentlyVisible = values[key] ?? column.visibleByDefault ?? true
    if (currentlyVisible && !column.required && visibleDataColumnCount <= 1) return
    setPersisted({
      storageKey,
      values: { ...values, [key]: !currentlyVisible },
    })
  }, [columns, storageKey, values, visibleDataColumnCount])

  const reset = useCallback(() => {
    setPersisted({ storageKey, values: {} })
    try {
      localStorage.removeItem(storageKey)
    } catch {
      // Defaults are still restored in memory.
    }
  }, [storageKey])

  return { isVisible, toggle, reset, visibility: values }
}
