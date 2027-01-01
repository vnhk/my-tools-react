import { useEffect, useState } from 'react'
import { dietApi } from '../../../api/cookBook'
export function useWeight(date: string, refresh?: number | null) {
  const [weights, set] = useState<{ date: string; kg: number }[]>([])
  const [error, fail] = useState(false)
  useEffect(() => {
    let active = true
    set([])
    fail(false)
    if (date)
      dietApi
        .weights('1900-01-01', date)
        .then((r) => {
          if (active) set(r.data)
        })
        .catch(() => {
          if (active) fail(true)
        })
    return () => {
      active = false
    }
  }, [date, refresh])
  return { measurement: weights[weights.length - 1], weights, error }
}
