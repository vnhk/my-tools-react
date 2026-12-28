import { useEffect, useReducer, useState } from 'react'
import { toPage, type Page } from '../api/crud'

type ListRequest<T> = (params: Record<string, unknown>) => Promise<{ data: Page<T> | T[] }>

// Re-fetch on changes to query values, independent of the caller's object identity.
export function usePagedRows<T>(getAll: ListRequest<T>, params: Record<string, unknown>) {
  const [result, setResult] = useState(() => toPage<T>([]))
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [version, reload] = useReducer(n => n + 1, 0)
  const query = JSON.stringify(params)
  useEffect(() => {
    let active = true
    setLoading(true)
    setFailed(false)
    getAll(JSON.parse(query))
      .then(({ data }) => { if (active) setResult(toPage(data ?? [])) })
      .catch(() => { if (active) setFailed(true) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [getAll, query, version])
  return { rows: result.content, total: result.totalElements, loading, failed, reload }
}
