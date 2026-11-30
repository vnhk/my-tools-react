export const PLN = (v: number) =>
    new Intl.NumberFormat('pl-PL', {style: 'currency', currency: 'PLN', maximumFractionDigits: 0}).format(v)

export const PCT = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`

