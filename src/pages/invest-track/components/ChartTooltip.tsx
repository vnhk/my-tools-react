import {PLN} from './dashboardFormatters'
import styles from '../DashboardPage.module.css'

interface ChartTooltipProps {
    active?: boolean
    label?: string | number
    payload?: {name?: string, color?: string, value?: number | null}[]
    format?: (value: number) => string
}

export function ChartTooltip({active, label, payload, format = PLN}: ChartTooltipProps) {
    if (!active || !payload?.length) return null
    return (
        <div className={styles.tooltip}>
            <p className={styles.tooltipLabel}>{label}</p>
            {payload.map(({name, color, value}) => value != null && (
                <p key={name} style={{color, margin: '2px 0', fontSize: 12}}>{name}: {format(value)}</p>
            ))}
        </div>
    )
}
