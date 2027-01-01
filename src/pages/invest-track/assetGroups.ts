export function formatAssetType(type: string) {
  return type.toLowerCase().replace(/[_-]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase())
}

export function groupAssets<T>(rows: T[], typeOf: (row: T) => string, hidden: ReadonlySet<string>) {
  const byType = new Map<string, T[]>()
  for (const row of rows) {
    const type = typeOf(row) || ''
    const group = byType.get(type)
    if (group) group.push(row)
    else byType.set(type, [row])
  }

  const options = [...byType.keys()].filter(Boolean).sort((a, b) => a.localeCompare(b))
  const groups = options.filter(type => !hidden.has(type)).map(type => ({
    type, label: formatAssetType(type), items: byType.get(type)!,
  }))
  // Older assets without a type have no filter button and stay visible.
  const untyped = byType.get('')
  if (untyped) groups.push({ type: '', label: 'Uncategorized', items: untyped })
  return { options, groups }
}
