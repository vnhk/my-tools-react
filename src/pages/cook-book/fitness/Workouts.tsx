import { useJournal } from './Journal'
export function Workouts() {
  const { data } = useJournal()
  return <h2>{data.draft ? 'Resume ' + data.draft.name : 'Workouts'}</h2>
}
