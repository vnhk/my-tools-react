import type { ProductionSummary } from './types'

export function matchesProduction(
  item: ProductionSummary, query: string, types: ReadonlySet<string>,
  categories: ReadonlySet<string>, includeFolder = false,
) {
  if (types.size && !types.has(item.type ?? '')) return false
  if (categories.size && !item.categories?.some(category => categories.has(category))) return false
  if (!query) return true
  const fields = [item.title, item.description, ...(item.categories ?? []), ...(item.tags ?? [])]
  if (includeFolder) {
    fields.splice(1, 0, item.productionName)
    return fields.join(' ').toLowerCase().includes(query)
  }
  return fields.some(field => field?.toLowerCase().includes(query))
}
