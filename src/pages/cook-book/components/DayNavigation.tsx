import { FaChevronLeft, FaChevronRight } from 'react-icons/fa'
import { TextField } from '../../../components/fields/TextField'
import { Button } from '../../../components/ui/Button'
import { plus } from '../fitness/model'

type Props = {
  date: string
  onChange: (date: string) => void
  label: string
  showLabel?: boolean
}

export function DayNavigation({ date, onChange, label, showLabel }: Props) {
  return (
    <>
      <Button aria-label="Previous day" onClick={() => onChange(plus(date, -1))}>
        <FaChevronLeft />
      </Button>
      <TextField type="date" label={showLabel ? label : undefined} aria-label={label}
        value={date} onChange={event => onChange(event.target.value)} />
      <Button aria-label="Next day" onClick={() => onChange(plus(date, 1))}>
        <FaChevronRight />
      </Button>
    </>
  )
}
