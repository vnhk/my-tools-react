import type {ReactNode} from 'react'
import {Button} from '../../../components/ui/Button'
import {useNotification} from '../../../components/ui/Notification'
import styles from '../WalletDetailPage.module.css'

interface SummaryProps {
    name: string
    description?: string | null
    onEdit: () => void
    onDelete: () => Promise<void>
    children: ReactNode
}

export function ValuationSummary({name, description, onEdit, onDelete, children}: SummaryProps) {
    const {showError} = useNotification()
    async function remove() {
        if (!window.confirm(`Are you sure you want to delete ${name}?`)) return
        try { await onDelete() }
        catch { showError(`Failed to delete ${name}`) }
    }
    return <div className={styles.kpiRow}>
        <div className={styles.kpi}>
            <span className={styles.kpiLabel}>Name</span>
            <span className={styles.kpiValue}>{name}{description && <><hr/>{description}</>}</span>
        </div>
        {children}
        <div className={styles.actions}>
            <Button onClick={onEdit}>Edit</Button>
            <Button variant="danger" onClick={remove}>Delete</Button>
        </div>
    </div>
}

interface MetricProps {
    label: string
    value: unknown
    currency: string
    highlight?: boolean
    signed?: boolean
}

export function Metric({label, value, currency, highlight, signed}: MetricProps) {
    const number = Number(value)
    const valid = value != null && Number.isFinite(number)
    const color = valid && (highlight || signed) ? (number >= 0 ? styles.positive : styles.negative) : ''
    return <div className={styles.kpi}>
        <span className={styles.kpiLabel}>{label}</span>
        <span className={`${styles.kpiValue} ${color}`}>
            {valid ? (signed && number >= 0 ? '+' : '') + number.toFixed(2) : '—'}
            {currency === '%' ? valid && '%' : <><hr/>{currency}</>}
        </span>
    </div>
}
