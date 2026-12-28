interface Order {
    sortDir: 'asc' | 'desc'
    sortBy: string
    page: number
    pageSize: number
}

// The chart always uses all dates. Amount columns sort numerically before pagination.
export function snapshotDates<T extends {snapshotDate: string}>(snapshots: T[], order: Order) {
    const {sortBy, sortDir, page, pageSize} = order
    const byDate = (a: T, b: T) => a.snapshotDate.localeCompare(b.snapshotDate)
    const chronological = [...snapshots].sort(byDate)
    const key = sortBy as keyof T
    const compare = sortBy === 'snapshotDate' ? byDate : (a: T, b: T) => Number(a[key]) - Number(b[key])
    const sorted = sortBy === 'snapshotDate' && sortDir === 'asc'
        ? chronological
        : [...snapshots].sort((a, b) => sortDir === 'asc' ? compare(a, b) : compare(b, a))
    return {chronological, rows: sorted.slice(page * pageSize, (page + 1) * pageSize)}
}
