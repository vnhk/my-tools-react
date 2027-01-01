import { useEffect, useRef, useState } from 'react'
import { dietApi } from '../../../api/cookBook'

// Daily is keyed by date, so each day owns its draft and pending request.
export function useDailyWeight(date: string) {
  const [kg, setKg] = useState('')
  const [saved, setSaved] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const edited = useRef(false)
  useEffect(() => {
    let active = true
    dietApi.weights(date, date).then(({ data }) => {
      if (!active || edited.current) return
      const value = String(data[0]?.kg ?? '')
      setKg(value)
      setSaved(value)
    }).catch(() => {
      if (active && !edited.current) setStatus('Unable to load weight')
    })
    return () => { active = false }
  }, [date])

  const invalid = kg !== '' && (!Number.isFinite(+kg) || +kg <= 0)
  const changed = kg !== '' && +kg !== +saved
  function edit(value: string) {
    edited.current = true
    setKg(value)
    setStatus('')
  }
  async function persist() {
    if (busy || invalid) return false
    if (!changed) return true
    setBusy(true)
    try {
      await dietApi.weigh(date, +kg)
      setSaved(kg)
      setStatus('Weight saved')
      return true
    } catch {
      setStatus('Could not save weight. Retry when connected.')
      return false
    } finally {
      setBusy(false)
    }
  }
  return { kg, edit, busy, changed, invalid, persist, status }
}
