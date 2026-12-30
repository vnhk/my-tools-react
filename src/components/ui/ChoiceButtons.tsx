import { Button } from './Button'
import styles from './ChoiceButtons.module.css'

interface ChoiceProps<T extends string> {
  label: string
  options: readonly (readonly [T, string])[]
  selected: T
  onChange: (choice: T) => void
}

export function ChoiceButtons<T extends string>({ label, options, selected, onChange }: ChoiceProps<T>) {
  return (
    <div role="group" aria-label={label} className={styles.choices}>
      {options.map(([value, name]) => (
        <Button key={value} type="button" aria-pressed={selected === value}
          variant={selected === value ? 'primary' : 'secondary'} onClick={() => onChange(value)}>
          {name}
        </Button>
      ))}
    </div>
  )
}
