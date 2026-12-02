import {Button} from '../../../components/ui/Button'
import styles from './AssetTypeFilter.module.css'

interface AssetTypeFilterProps {
    label: string
    options: string[]
    hiddenTypes: ReadonlySet<string>
    onToggle: (type: string) => void
    onToggleAll: (selectAll: boolean) => void
}

function formatType(type: string): string {
    return type.toLowerCase().replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function AssetTypeFilter({label, options, hiddenTypes, onToggle, onToggleAll}: AssetTypeFilterProps) {
    if (options.length === 0) return null

    const allSelected = options.every((type) => !hiddenTypes.has(type))

    return (
        <div className={styles.filters} role="group" aria-label={`${label} filters`}>
            <span className={styles.label}>{label}:</span>
            <Button
                type="button"
                size="sm"
                variant={allSelected ? 'primary' : 'secondary'}
                aria-pressed={allSelected}
                onClick={() => onToggleAll(!allSelected)}
            >
                All
            </Button>
            {options.map((type) => {
                const selected = !hiddenTypes.has(type)
                return (
                    <Button
                        key={type}
                        type="button"
                        size="sm"
                        variant={selected ? 'primary' : 'secondary'}
                        aria-pressed={selected}
                        onClick={() => onToggle(type)}
                    >
                        {formatType(type)}
                    </Button>
                )
            })}
        </div>
    )
}
