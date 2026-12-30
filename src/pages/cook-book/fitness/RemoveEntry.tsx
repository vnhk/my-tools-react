import { FaTrashAlt } from 'react-icons/fa'
import { type Activity, type Session, removeEntry, resultText } from './model'
import { Button } from './ui'

export function RemoveEntry({ workout, item, index, apply }: {
  workout: Session
  item: Activity
  index?: number
  apply: (next: Session) => void
}) {
  const set = index === undefined ? undefined : item.sets[index]
  const label = index === undefined ? 'Remove exercise' : 'Remove set ' + (index + 1)
  const detail = set ? resultText(item.x, set) : item.sets.length + (item.sets.length === 1 ? ' set' : ' sets')
  const description = label + ' · ' + item.x.name + ' · ' + detail
  return (
    <Button
      variant="danger"
      icon={<FaTrashAlt aria-hidden />}
      aria-label={description}
      title={description}
      onClick={() => {
        if (confirm(description + '?')) apply(removeEntry(workout, item.id, set?.id))
      }}
    />
  )
}
