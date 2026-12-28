import { useState, useEffect } from 'react'
import { identity } from './offline'
import { Fitness, FitnessProvider } from './FitnessProvider'
import { Workouts } from './Workouts'
export function OfflineWorkout() {
  const [ready, set] = useState(false)
  useEffect(() => {
    void identity().then((k) => set(!!k && !!localStorage.getItem(k)))
  }, [])
  return ready ? (
    <FitnessProvider>
      <Fitness>
        <Workouts />
      </Fitness>
    </FitnessProvider>
  ) : (
    <p>Connect to resume your session.</p>
  )
}
