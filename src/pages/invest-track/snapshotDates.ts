export function snapshotDates<T extends { snapshotDate: string }>(snapshots: T[], direction: 'asc' | 'desc') {
  const compare = (a: T, b: T) => a.snapshotDate.localeCompare(b.snapshotDate)
  const chronological = [...snapshots].sort(compare)
  const sortedSnapshots = direction === 'asc' ? chronological : [...snapshots].sort((a, b) => compare(b, a))
  return { chronological, sortedSnapshots }
}
