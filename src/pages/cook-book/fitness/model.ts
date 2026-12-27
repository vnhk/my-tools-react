export const modes = ['Weight + reps', 'Reps', 'Added kg', 'Assisted kg', 'Duration']
export function exercise(
  name = '',
  muscle = '',
  equipment = '',
  mode = modes[0],
  id = crypto.randomUUID() as string,
) {
  return {
    id,
    name,
    muscle,
    equipment,
    mode,
    secondary: '',
    instructions: '',
    notes: '',
    rest: 90,
    favorite: false,
    archived: false,
  }
}
export type Exercise = ReturnType<typeof exercise>
export const starters = [
  exercise('Bench press', 'Chest', 'Barbell', modes[0], 'bench'),
  exercise('Squat', 'Legs', 'Barbell', modes[0], 'squat'),
  exercise('Deadlift', 'Back', 'Barbell', modes[0], 'deadlift'),
  exercise('Push-up', 'Chest', 'Bodyweight', 'Reps', 'push'),
  exercise('Pull-up', 'Back', 'Bar', 'Added kg', 'pull'),
  exercise('Plank', 'Core', 'Bodyweight', 'Duration', 'plank'),
]
export function matches(x: Exercise, q = '', equipment = '', muscle = '', favorites = false) {
  return (
    !x.archived &&
    x.name.toLowerCase().includes(q.trim().toLowerCase()) &&
    (!equipment || x.equipment === equipment) &&
    (!muscle || [x.muscle, x.secondary].includes(muscle)) &&
    (!favorites || x.favorite)
  )
}
export const initial = { exercises: starters }
export type Journal = typeof initial
export function upsert<T extends { id: string }>(list: T[], item: T) {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]
}
