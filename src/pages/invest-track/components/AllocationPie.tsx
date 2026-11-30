import {useMemo} from 'react'
import {Cell, Pie, PieChart, ResponsiveContainer, Tooltip} from 'recharts'
import type {AllocationEntry} from '../../../api/investments'
import {PLN} from './dashboardFormatters'
import styles from './AllocationPie.module.css'

const PIE_COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#a855f7', '#ec4899', '#14b8a6']

interface AllocationGroup {
    type: string
    label: string
    valuePln: number
}

function formatType(type: string): string {
    return type.toLowerCase().replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function AllocationPie({data}: {data: AllocationEntry[]}) {
    const groups = useMemo(() => {
        const totals = new Map<string, number>()
        data.forEach((entry) => {
            const type = entry.type?.trim().toLowerCase() || 'other'
            totals.set(type, (totals.get(type) ?? 0) + entry.valuePln)
        })
        return [...totals.entries()]
            .map(([type, valuePln]): AllocationGroup => ({type, label: formatType(type), valuePln}))
            .sort((a, b) => b.valuePln - a.valuePln)
    }, [data])
    const total = groups.reduce((sum, group) => sum + group.valuePln, 0)

    return (
        <div>
            <ResponsiveContainer width="100%" height={250} minWidth={0}>
                <PieChart>
                    <Pie
                        data={groups}
                        dataKey="valuePln"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={100}
                        paddingAngle={2}
                        label={({percent}) => `${((percent ?? 0) * 100).toFixed(0)}%`}
                        labelLine={false}
                        isAnimationActive={false}
                    >
                        {groups.map((group, index) => (
                            <Cell key={group.type} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                    </Pie>
                    <Tooltip formatter={(value) => PLN(Number(value))} />
                </PieChart>
            </ResponsiveContainer>
            <div className={styles.breakdown} aria-label="Asset allocation totals by type">
                {groups.map((group, index) => (
                    <div className={styles.row} key={group.type}>
                        <span className={styles.type}>
                            <span className={styles.swatch} style={{backgroundColor: PIE_COLORS[index % PIE_COLORS.length]}} />
                            {group.label}
                        </span>
                        <strong className={styles.amount}>{PLN(group.valuePln)}</strong>
                        <span className={styles.share}>{total > 0 ? `${(group.valuePln / total * 100).toFixed(1)}%` : '0%'}</span>
                    </div>
                ))}
            </div>
        </div>
    )
}
