import { useId, useMemo, useState } from 'react'
import { FaChevronDown, FaChevronUp, FaTags, FaTimes } from 'react-icons/fa'
import { Button } from '../../components/ui/Button'
import { Checkbox } from '../../components/fields/Checkbox'
import { TextField } from '../../components/fields/TextField'
import type { TagMatch } from './api'
import styles from './PhotoTimelinePage.module.css'

interface Props {
  counts: Record<string, number>
  selected: string[]
  match: TagMatch
  onSelect: (tags: string[]) => void
  onMatch: (match: TagMatch) => void
}

export function PhotoTagSearch({ counts, selected, match, onSelect, onMatch }: Props) {
  const panelId = useId()
  const [expanded, setExpanded] = useState(false)
  const [query, setQuery] = useState('')
  const tags = useMemo(() => Object.entries(counts)
    .filter(([tag]) => tag.trim())
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b)), [counts])
  const needle = query.trim().toLowerCase()
  const remove = (tag: string) => onSelect(selected.filter(value => value !== tag))
  const visible = expanded ? tags.filter(([tag]) => tag.toLowerCase().includes(needle)) : []

  if (!tags.length && !selected.length) return null

  return (
    <div className={styles.tagSearch}>
      <div className={styles.tagRow}>
        <Button size="sm" icon={<FaTags />} aria-expanded={expanded} aria-controls={panelId}
          onClick={() => setExpanded(!expanded)}>
          {selected.length ? `${match === 'ALL' ? 'All tags' : 'Any tag'} (${selected.length})` : 'Filter by tags'}
          {expanded ? <FaChevronUp /> : <FaChevronDown />}
        </Button>
        {selected.map(tag => (
          <Button key={tag} size="sm" className={styles.tagChip} aria-label={`Remove tag ${tag}`}
            onClick={() => remove(tag)}>
            {tag} <FaTimes aria-hidden="true" />
          </Button>
        ))}
        {selected.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => { onSelect([]); setQuery('') }}>Clear tags</Button>
        )}
      </div>
      <div id={panelId} hidden={!expanded}>
        <div className={styles.tagRow} role="group" aria-label="Match selected tags">
          {(['ALL', 'ANY'] as const).map(mode => (
            <Button key={mode} size="sm" aria-pressed={match === mode}
              variant={match === mode ? 'primary' : 'secondary'} onClick={() => onMatch(mode)}>
              {mode === 'ALL' ? 'All tags' : 'Any tag'}
            </Button>
          ))}
          <span className={styles.tagHint}>
            {match === 'ALL' ? 'Require every selected tag.' : 'Require at least one selected tag.'}
          </span>
        </div>
        <TextField type="search" aria-label="Find a tag" placeholder="Find a tag…"
          value={query} onChange={event => setQuery(event.target.value)} />
        <div className={styles.tagOptions}>
          {visible.map(([tag, count]) => (
            <Checkbox key={tag} label={`${tag} (${count})`} checked={selected.includes(tag)}
              onChange={event => event.target.checked ? onSelect([...selected, tag]) : remove(tag)} />
          ))}
          {!visible.length && <span className={styles.tagHint}>No matching tags</span>}
        </div>
      </div>
    </div>
  )
}
