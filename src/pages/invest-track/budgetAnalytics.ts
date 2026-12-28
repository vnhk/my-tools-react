import type {BudgetEntry} from '../../api/investments'

// Preserve the existing conversion rates until the API returns converted amounts.
export function toPln(value: number, currency: string): number {
    if (currency === 'EUR') return value * 4.34
    if (currency === 'USD') return value * 3.7
    return value
}

export function fmt(amount: number, currency = 'PLN'): string {
    return new Intl.NumberFormat('pl-PL', {
        style: 'currency', currency, maximumFractionDigits: 2,
    }).format(Math.abs(amount))
}

type Entry = Pick<BudgetEntry, 'entryDate' | 'entryType' | 'currency' | 'value' | 'category' | 'tags'>

function rank(totals: Map<string, number>) {
    return [...totals].sort(([, a], [, b]) => b - a).slice(0, 10)
        .map(([name, total]) => ({name, total: Math.round(total)}))
}

export function summarizeBudget(entries: Entry[], from: string, to: string, categories: Set<string>) {
    const months = new Map<string, {income: number; expense: number}>()
    const byCategory = {income: new Map<string, number>(), expense: new Map<string, number>()}
    const byTag = {income: new Map<string, number>(), expense: new Map<string, number>()}
    for (const entry of entries) {
        const date = entry.entryDate
        const category = entry.category || 'Uncategorized'
        if (!date || (from && date < from) || (to && date > to) || !categories.has(category)) continue
        const key = date.slice(0, 7)
        const type = entry.entryType === 'Income' ? 'income' : 'expense'
        const amount = toPln(Number(entry.value), entry.currency ?? 'PLN')
        const month = months.get(key) ?? {income: 0, expense: 0}
        month[type] += amount
        months.set(key, month)
        const totals = byCategory[type]
        totals.set(category, (totals.get(category) ?? 0) + amount)
        const tags = byTag[type]
        for (const name of new Set(entry.tags?.split(',').map(tag => tag.trim()).filter(Boolean))) {
            tags.set(name, (tags.get(name) ?? 0) + amount)
        }
    }
    const monthlyData = [...months].sort(([a], [b]) => a.localeCompare(b))
        .map(([month, {income, expense}]) => ({month, income: Math.round(income), expense: Math.round(expense)}))
    return {
        monthlyData, topExpByCategory: rank(byCategory.expense), topIncByCategory: rank(byCategory.income),
        topExpByTag: rank(byTag.expense), topIncByTag: rank(byTag.income),
    }
}

export function buildAvgPie(entries: BudgetEntry[], year: number) {
    const yearEntries = entries.filter(e =>
        e.entryDate && e.entryDate.startsWith(String(year)) && e.entryType === 'Expense',
    )
    const allMonths = new Set<string>()
    const byCat: Record<string, number> = Object.create(null)
    for (const e of yearEntries) {
        allMonths.add(e.entryDate!.slice(0, 7))
        const cat = e.category || 'Uncategorized'
        byCat[cat] = (byCat[cat] ?? 0) + toPln(Number(e.value), e.currency ?? 'PLN')
    }
    const numMonths = Math.max(1, allMonths.size)
    const avg: Record<string, number> = Object.create(null)
    for (const [cat, total] of Object.entries(byCat)) avg[cat] = total / numMonths

    const totalAvg = Object.values(avg).reduce((s, v) => s + v, 0)
    const grouped: [string, number][] = []
    let otherSum = 0
    for (const [cat, v] of Object.entries(avg).sort(([, a], [, b]) => b - a)) {
        const pct = totalAvg > 0 ? (v / totalAvg) * 100 : 0
        if (pct < 1) otherSum += v
        else grouped.push([cat, v])
    }
    if (otherSum > 0) grouped.push(['Other', otherSum])
    return grouped.map(([name, value]) => ({name, value: Math.round(value)}))
}
