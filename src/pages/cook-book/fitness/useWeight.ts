import { useEffect, useState } from 'react'
import { dietApi } from '../../../api/cookBook'
export function useWeight(date: string, refresh?: number | null) {
  const [measurement, set] = useState<{ date: string; kg: number }>()
  const [error, fail] = useState(false)
  useEffect(() => {
    let active = true
    set(undefined)
    fail(false)
    if (date)
      dietApi
        .weights('1900-01-01', date)
        .then((r) => {
          if (active) set(r.data[r.data.length - 1])
        })
        .catch(() => {
          if (active) fail(true)
        })
    return () => {
      active = false
    }
  }, [date, refresh])
  return { measurement, error }
}
