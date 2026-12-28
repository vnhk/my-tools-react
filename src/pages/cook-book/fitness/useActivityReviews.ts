import { useEffect, useState } from 'react'
import { dietApi, type DietDayDto } from '../../../api/cookBook'
import type { Session } from './model'

export function useActivityReviews(sessions?: Session[]) {
  const [pending, setPending] = useState<DietDayDto[]>([])
  const [editing, edit] = useState<DietDayDto>()
  const [deferred, defer] = useState<string[]>([])
  const [activityVersion, refresh] = useState(0)
  const [failed, fail] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (!sessions) return
    let current = true
    dietApi
      .activityReviews()
      .then(({ data }) => {
        if (!current) return
        setPending(data)
        fail(false)
      })
      .catch(() => {
        if (current) fail(true)
      })
    return () => {
      current = false
    }
  }, [sessions, attempt, activityVersion])

  const day = editing ?? pending.find((d) => d.activityReviewId && !deferred.includes(d.activityReviewId))
  function close() {
    const id = day?.activityReviewId
    if (id) defer((ids) => [...ids, id])
    edit(undefined)
  }
  function saved() {
    edit(undefined)
    setPending((list) => list.filter((d) => d.date !== day?.date))
    refresh((v) => v + 1)
  }

  return { day, edit, close, saved, activityVersion, failed, retry: () => retry((v) => v + 1) }
}
