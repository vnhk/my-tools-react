import styles from './FilteredAssetTotal.module.css'

export interface AssetAmount {
  value: number | null | undefined
  currency: string | null | undefined
}

interface FilteredAssetTotalProps {
  items: AssetAmount[]
}

function formatAmount(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {style: 'currency', currency}).format(value)
  } catch {
    return `${value.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} ${currency}`
  }
}

export function FilteredAssetTotal({items}: FilteredAssetTotalProps) {
  const totals = new Map<string, number>()
  for (const item of items) {
    const currency = item.currency?.trim().toUpperCase() || 'PLN'
    totals.set(currency, (totals.get(currency) ?? 0) + (item.value ?? 0))
  }

  return (
    <div className={styles.total} aria-live="polite">
      <span className={styles.label}>Visible total</span>
      <div className={styles.amounts}>
        {[...totals.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([currency, value]) => (
          <span className={styles.amount} key={currency}>{formatAmount(value, currency)}</span>
        ))}
        {totals.size === 0 && <span className={styles.amount}>{formatAmount(0, 'PLN')}</span>}
      </div>
    </div>
  )
}
