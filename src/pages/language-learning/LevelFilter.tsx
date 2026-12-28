import { Checkbox } from '../../components/fields/Checkbox'
import styles from './LevelFilter.module.css'

export const ALL_LEVELS = ['N/A', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2']

export function LevelFilter({ levels, onChange }: { levels: string[]; onChange: (levels: string[]) => void }) {
  return <>
    <span className={styles.label}>Levels:</span>
    {ALL_LEVELS.map(level => <Checkbox key={level} label={level} checked={levels.includes(level)}
      onChange={event => onChange(event.target.checked ? [...levels, level] : levels.filter(l => l !== level))} />)}
  </>
}
