import {PLN} from './dashboardFormatters'
import styles from '../DashboardPage.module.css'

interface ChartTooltipProps {
    active?: boolean
    label?: string | number
    payload?: {
        name?: string
        color?: string
        value?: number | null
        payload?: {date?: string, month?: string, label?: string}
    }[]
    format?: (value: number) => string
}

export function ChartTooltip({active, label, payload, format = PLN}: ChartTooltipProps) {
    if (!active || !payload?.length) return null
    // Keep the point's calendar date independent of axis ticks and browser time zones.
    const point = payload.find(({payload: row}) => row?.date || row?.month || row?.label)?.payload
    const heading = point?.date || point?.month || point?.label || label
    return (
        <div className={styles.tooltip} role="tooltip">
            {heading != null && <strong className={styles.tooltipLabel}>{heading}</strong>}
            {payload.map(({name, color, value}) => value != null && (
                <div key={name} className={styles.tooltipRow}>
                    <span className={styles.tooltipMarker} style={{backgroundColor: color}} aria-hidden />
                    <span>{name}</span>
                    <span className={styles.tooltipValue}>{format(value)}</span>
                </div>
            ))}
        </div>
    )
}
