import { useEffect, useState } from 'react'
import { getEntityConfig, getEntityConfigs } from '../api/entityConfig'

// The startup prefetch can still be in flight when the first form or filter mounts.
export function useEntityConfig(name: string) {
  const [failed, setFailed] = useState(false)
  const [, refresh] = useState(0)
  useEffect(() => {
    setFailed(false)
    if (getEntityConfig(name)) return
    let active = true
    getEntityConfigs().then(
      () => { if (active) refresh(n => n + 1) },
      () => { if (active) setFailed(true) },
    )
    return () => { active = false }
  }, [name])
  return { config: getEntityConfig(name), failed }
}
