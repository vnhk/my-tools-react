import { useEffect, useState } from 'react'

export function useStreamingRequest<T>(load: () => Promise<{ data: T }>) {
  const [revision, setRevision] = useState(Date.now)
  const [result, setResult] = useState<{ load: typeof load, revision: number, data: T | null }>()

  useEffect(() => {
    let active = true
    const finish = (data: T | null) => {
      if (active) setResult({ load, revision, data })
    }
    load().then(response => finish(response.data), () => finish(null))
    return () => { active = false }
  }, [load, revision])

  const current = result?.load === load && result.revision === revision
  return {
    data: current ? result.data : null,
    loading: !current,
    reload: () => setRevision(value => value + 1),
    revision,
  }
}
