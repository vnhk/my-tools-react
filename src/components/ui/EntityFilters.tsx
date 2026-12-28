import { type KeyboardEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Checkbox } from '../fields/Checkbox'
import { TextField } from '../fields/TextField'
import { useEntityConfig } from '../../hooks/useEntityConfig'
import { fieldChoices } from '../../api/entityConfig'
import type { FilterValues } from '../../hooks/useEntityFilters'
import styles from './EntityFilters.module.css'
import { FaFilter, FaTimes } from 'react-icons/fa'
import { Button } from './Button'

interface EntityFiltersProps {
    entityName: string
    filters: FilterValues
    onFiltersChange: (key: string, value: string | string[] | undefined) => void
    onClear: () => void
    dynamicOptions?: Record<string, string[]>
}

export function EntityFilters({
    entityName, filters, onFiltersChange, onClear, dynamicOptions,
}: EntityFiltersProps) {
    const [open, setOpen] = useState(false)
    const [panelLeftOffset, setPanelLeftOffset] = useState<number>()
    const [draftFilters, setDraftFilters] = useState<FilterValues>(filters)
    const {config} = useEntityConfig(entityName)
    const fields = Object.values(config ?? {}).filter(field => field.filterable)
    const rootRef = useRef<HTMLDivElement>(null)
    const panelRef = useRef<HTMLDivElement>(null)

    const updatePanelPosition = useCallback(() => {
        const panel = panelRef.current
        const root = rootRef.current
        if (!panel || !root) return
        const panelWidth = panel.getBoundingClientRect().width
        const rootLeft = root.getBoundingClientRect().left
        const maxLeft = Math.max(8, document.documentElement.clientWidth - panelWidth - 8)
        const viewportLeft = Math.max(8, Math.min(rootLeft, maxLeft))
        setPanelLeftOffset(viewportLeft - rootLeft)
    }, [])

    useLayoutEffect(() => {
        if (open) updatePanelPosition()
    }, [open, updatePanelPosition])

    useEffect(() => {
        if (!open) return
        window.addEventListener('resize', updatePanelPosition)
        return () => window.removeEventListener('resize', updatePanelPosition)
    }, [open, updatePanelPosition])

    // Panel floats as a dropdown, so a click outside (not just the toggle) closes it —
    // same pattern as CustomSelect/JsonFieldsMenu elsewhere in this app.
    useEffect(() => {
        if (!open) return
        const handleClick = (e: MouseEvent) => {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
        }
        document.addEventListener('mousedown', handleClick)
        return () => document.removeEventListener('mousedown', handleClick)
    }, [open])

    useEffect(() => { setDraftFilters(filters) }, [filters])

    const update = (key: string, value: FilterValues[string], immediate = false) => {
        setDraftFilters(prev => ({ ...prev, [key]: value }))
        if (immediate && value !== filters[key]) onFiltersChange(key, value)
    }

    const commitText = useCallback(() => {
        for (const [key, value] of Object.entries(draftFilters)) {
            const field = config?.[key]
            if (key !== 'filter' && (!field || fieldChoices(field) || (field.dataType && field.dataType !== 'TEXT'))) continue
            if (value !== filters[key]) onFiltersChange(key, value)
        }
    }, [config, draftFilters, filters, onFiltersChange])

    useEffect(() => {
        const timer = setTimeout(commitText, 3000)
        return () => clearTimeout(timer)
    }, [commitText])

    const inputEvents = {
        onBlur: commitText,
        onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) commitText()
        },
    }

    const hasActiveFilters = Object.keys(filters).length > 0
    if (!fields.length) return null

    const choices = fields.map(field => ({...field, options: fieldChoices(field, dynamicOptions?.[field.field])}))
    const text = choices.filter(f => !f.options && (!f.dataType || f.dataType === 'TEXT'))
    const ranges = choices.filter(f => !f.options && ['DATE', 'DATETIME', 'NUMBER'].includes(f.dataType))
    const search = {field: 'filter', displayName: 'Search all fields'}

    function textFilter({field, displayName}: typeof search) {
        return <TextField key={field} label={displayName} value={draftFilters[field] ?? ''}
            placeholder={field === 'filter' ? 'Type to search...' : undefined}
            onChange={event => update(field, event.target.value || undefined)} {...inputEvents} />
    }

    return (
        <div className={styles.root} ref={rootRef}>
            <Button
                type="button"
                size="sm"
                variant={hasActiveFilters ? 'primary' : 'secondary'}
                icon={<FaFilter />}
                aria-expanded={open}
                onClick={() => setOpen(o => !o)}
                title={hasActiveFilters ? 'Toggle Filters (active)' : 'Toggle Filters'}
            >
                Filters
            </Button>
            {hasActiveFilters && (
                <Button type="button" size="sm" variant="ghost" icon={<FaTimes />} className={styles.clearBtn}
                        onClick={onClear} title="Clear all filters">
                    Clear
                </Button>
            )}

            {open && (
                <div
                    ref={panelRef}
                    className={styles.panel}
                    style={panelLeftOffset === undefined ? undefined : {left: panelLeftOffset}}
                >
                    {textFilter(search)}
                    {choices.map(({field, displayName, options}) => {
                        if (!options) return null
                        const selected = draftFilters[field] ?? []
                        const values = Array.isArray(selected) ? selected : [selected]
                        return (
                            <div key={field} className={styles.filterGroup} role="group" aria-label={displayName}>
                                <span className={styles.label}>{displayName}</span>
                                <div className={styles.checkboxRow}>
                                    {options.map(option => {
                                        const checked = values.includes(option)
                                        return <Checkbox key={option} checked={checked} label={option} onChange={() => {
                                            const next = checked ? values.filter(v => v !== option) : [...values, option]
                                            update(field, next.length ? next : undefined, true)
                                        }} />
                                    })}
                                </div>
                            </div>
                        )
                    })}
                    {text.map(textFilter)}
                    {ranges.map(({field, displayName, dataType}) => {
                        const numeric = dataType === 'NUMBER'
                        const type = numeric ? 'number' : dataType === 'DATETIME' ? 'datetime-local' : 'date'
                        return (
                            <div key={field} className={styles.filterGroup}>
                                <span className={styles.label}>{displayName}</span>
                                <div className={styles.rangeRow}>
                                    {['from', 'to'].map(bound => {
                                        const key = field + '_' + bound
                                        const hint = bound === 'from' ? 'Min' : 'Max'
                                        return <TextField key={key} type={type} aria-label={displayName + ' ' + bound}
                                            placeholder={numeric ? hint : undefined} value={draftFilters[key] ?? ''}
                                            onChange={event => update(key, event.target.value || undefined, true)} />
                                    })}
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
