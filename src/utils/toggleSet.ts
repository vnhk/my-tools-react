export function toggleSet<T>(previous: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(previous)
  if (!next.delete(value)) next.add(value)
  return next
}
