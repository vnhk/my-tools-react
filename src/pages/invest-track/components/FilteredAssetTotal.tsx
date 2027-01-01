import styles from './FilteredAssetTotal.module.css'

interface AssetTotalProps {
  items: readonly {currentValue: number | null | undefined; currency?: string | null}[]
}

function formatAmount(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {style: 'currency', currency}).format(value)
  } catch {
    return `${value.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} ${currency}`
  }
}

export function AssetAmounts({items}: AssetTotalProps) {
  const totals = new Map<string, number>()
  for (const item of items) {
    const currency = item.currency?.trim().toUpperCase() || 'PLN'
    totals.set(currency, (totals.get(currency) ?? 0) + (item.currentValue ?? 0))
  }

  if (!totals.size) totals.set('PLN', 0)
  return (
    <div className={styles.amounts}>
      {[...totals].sort(([left], [right]) => left.localeCompare(right)).map(([currency, value]) => (
        <span className={styles.amount} key={currency} data-currency={currency}>
          {formatAmount(value, currency)}
        </span>
      ))}
    </div>
  )
}

export function FilteredAssetTotal({items}: AssetTotalProps) {
  return (
    <div className={styles.total} aria-live="polite">
      <span className={styles.label}>Visible total</span>
      <AssetAmounts items={items} />
    </div>
  )
}
