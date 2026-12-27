import { useState, useEffect } from 'react'
import { identity } from './offline'
import { Fitness } from './Journal'
import { Workouts } from './Workouts'
export function OfflineWorkout() {
  const [ready, set] = useState(false)
  useEffect(() => {
    void identity().then((k) => set(!!k && !!localStorage.getItem(k)))
  }, [])
  return ready ? (
    <Fitness>
      <Workouts />
    </Fitness>
  ) : (
    <p>Connect to resume your session.</p>
  )
}
