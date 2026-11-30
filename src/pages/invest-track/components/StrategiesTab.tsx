import {useEffect, useState} from 'react'
import {CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts'
import {type InvestmentRecommendation, recommendationsApi} from '../../../api/investments'
import styles from '../DashboardPage.module.css'

// ── Short Term Strategies tab ─────────────────────────────────────────────────

interface StrategyChartData {
    name: string
    total: number
    overallRisky: string
    overallGood: string
    overallBest: string
    series: { date: string; Best: number | null; Good: number | null; Risky: number | null }[]
}

function calcSuccessRate(recs: InvestmentRecommendation[]): string {
    const good = recs.filter(r => r.recommendationResult === 'Good').length
    const bad = recs.filter(r => r.recommendationResult === 'Bad').length
    const total = good + bad
    return total > 0 ? (good / total).toFixed(2) : '0'
}

function buildStrategyChartData(name: string, recs: InvestmentRecommendation[]): StrategyChartData {
    // Group by date
    const byDate: Record<string, InvestmentRecommendation[]> = {}
    for (const r of recs) {
        if (!byDate[r.date]) byDate[r.date] = []
        byDate[r.date].push(r)
    }

    const series = Object.keys(byDate).sort().map(date => {
        const day = byDate[date]
        const byType: Record<string, InvestmentRecommendation[]> = {}
        for (const r of day) {
            if (!byType[r.recommendationType]) byType[r.recommendationType] = []
            byType[r.recommendationType].push(r)
        }
        const rate = (type: string) => {
            const t = byType[type]
            if (!t?.length) return null
            const g = t.filter(r => r.recommendationResult === 'Good').length
            const b = t.filter(r => r.recommendationResult === 'Bad').length
            return g + b > 0 ? g / (g + b) : null
        }
        return {date, Best: rate('Best'), Good: rate('Good'), Risky: rate('Risky')}
    })

    const byType: Record<string, InvestmentRecommendation[]> = {}
    for (const r of recs) {
        if (!byType[r.recommendationType]) byType[r.recommendationType] = []
        byType[r.recommendationType].push(r)
    }

    return {
        name,
        total: recs.length,
        overallRisky: byType['Risky'] ? calcSuccessRate(byType['Risky']) : '0',
        overallGood: byType['Good'] ? calcSuccessRate(byType['Good']) : '0',
        overallBest: byType['Best'] ? calcSuccessRate(byType['Best']) : '0',
        series,
    }
}

function PctTooltipStrategy({active, payload, label}: any) {
    if (!active || !payload?.length) return null
    return (
        <div className={styles.tooltip}>
            <p className={styles.tooltipLabel}>{label}</p>
            {payload.map((p: any) => p.value != null && (
                <p key={p.name} style={{color: p.color, margin: '2px 0', fontSize: 12}}>
                    {p.name}: {(p.value * 100).toFixed(1)}%
                </p>
            ))}
        </div>
    )
}

export function StrategiesTab() {
    const [strategies, setStrategies] = useState<StrategyChartData[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        recommendationsApi.getAll({size: 10000, page: 0, sort: 'date,asc'})
            .then(res => {
                const items: InvestmentRecommendation[] = res.data.content
                const grouped: Record<string, InvestmentRecommendation[]> = {}
                for (const item of items) {
                    if (!grouped[item.strategy]) grouped[item.strategy] = []
                    grouped[item.strategy].push(item)
                }
                setStrategies(Object.entries(grouped).map(([name, recs]) => buildStrategyChartData(name, recs)))
            })
            .finally(() => setLoading(false))
    }, [])

    if (loading) return <div className={styles.loading}>Loading strategies…</div>
    if (!strategies.length) return <div className={styles.empty}>No strategy data</div>

    return (
        <div className={styles.strategyGrid}>
            {strategies.map(s => (
                <div key={s.name} className={styles.strategyCard}>
                    <div className={styles.strategyHeader}>
                        <span className={styles.strategyName}>{s.name}</span>
                        <span className={styles.strategyOverall}>
              Risky: {s.overallRisky}, Good: {s.overallGood}, Best: {s.overallBest}
            </span>
                    </div>
                    {s.series.length > 1 ? (
                        <ResponsiveContainer width="100%" height={220} minWidth={0}>
                            <LineChart data={s.series} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                                <XAxis dataKey="date" tick={{fontSize: 9, fill: '#888'}} tickLine={false}
                                       interval="preserveStartEnd"/>
                                <YAxis domain={[0, 1]} tickFormatter={v => `${(v * 100).toFixed(0)}%`}
                                       tick={{fontSize: 10, fill: '#888'}} tickLine={false}/>
                                <Tooltip content={<PctTooltipStrategy/>}/>
                                <Legend wrapperStyle={{fontSize: 11}}/>
                                <Line type="monotone" dataKey="Best" stroke="#22c55e" strokeWidth={1.5} dot={false}
                                      isAnimationActive={false} connectNulls/>
                                <Line type="monotone" dataKey="Good" stroke="#6366f1" strokeWidth={1.5} dot={false}
                                      isAnimationActive={false} connectNulls/>
                                <Line type="monotone" dataKey="Risky" stroke="#ef4444" strokeWidth={1.5} dot={false}
                                      isAnimationActive={false} connectNulls/>
                            </LineChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className={styles.empty} style={{height: 100}}>Not enough data</div>
                    )}
                </div>
            ))}
        </div>
    )
}

