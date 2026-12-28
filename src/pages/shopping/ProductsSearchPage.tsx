import { SelectField } from '../../components/fields/SelectField'
import { TextField } from '../../components/fields/TextField'
import { usePagedRows } from '../../hooks/usePagedRows'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useNotification } from '../../components/ui/Notification'
import { shoppingApi, type ProductDto, type SearchResponse } from '../../api/shopping'
import styles from './shopping.module.css'

const SHOPS = ['Media Expert', 'RTV Euro AGD', 'Morele', 'Centrum Rowerowe']

const limits = [
  ['discountMin', 'Discount Min (%)'], ['discountMax', 'Discount Max (%)'], ['months', 'Months'],
  ['prevPriceMin', 'Prev Price Min'], ['prevPriceMax', 'Prev Price Max'],
] as const
const options = (values: string[]) => values.map(value => ({ value, label: value }))
const optionalNumber = (value: string) => value ? Number(value) : undefined

export function ProductsSearchPage({ offers = false }: { offers?: boolean }) {
  const navigate = useNavigate()
  const { showError } = useNotification()
  const { rows } = usePagedRows(shoppingApi.getCategories, {})
  const categories = [...rows].sort()
  const [category, setCategory] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [bounds, setBounds] = useState({ discountMin: '10', discountMax: '100', months: '3', prevPriceMin: '', prevPriceMax: '' })
  const [shop, setShop] = useState('')
  const [name, setName] = useState('')
  const [result, setResult] = useState<SearchResponse | null>(null)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(false)

  async function search(page = 0) {
    setLoading(true)
    setPage(page)
    const common = { shop: shop || undefined, name: name || undefined, page, size: 20 }
    try {
      const response = offers
        ? await shoppingApi.getBestOffers({
          ...common, categories: selected.length ? selected : undefined, months: optionalNumber(bounds.months) ?? 3,
          discountMin: optionalNumber(bounds.discountMin), discountMax: optionalNumber(bounds.discountMax),
          prevPriceMin: optionalNumber(bounds.prevPriceMin), prevPriceMax: optionalNumber(bounds.prevPriceMax),
        })
        : await shoppingApi.searchProducts({ ...common, category: category || undefined })
      setResult(response.data)
    } catch { showError('Search failed') }
    finally { setLoading(false) }
  }

  return (
    <div className={styles.page}>
      <div className={styles.searchBar}>
        {offers && limits.map(([key, label]) => (
          <TextField key={key} type="number" label={label} value={bounds[key]}
            min={key === 'months' ? 1 : undefined} max={key === 'months' ? 12 : undefined}
            onChange={e => setBounds({ ...bounds, [key]: e.target.value })} />
        ))}
        <SelectField label="Shop" placeholder="All shops" options={options(SHOPS)}
          value={shop} onChange={e => setShop(e.target.value)} />
        {!offers && <SelectField label="Category" placeholder="All categories" options={options(categories)}
          value={category} onChange={e => setCategory(e.target.value)} />}
        <TextField label="Product Name" placeholder="e.g. laptop" value={name}
          onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void search() }} />
        <Button variant="primary" onClick={() => search()} disabled={loading}>Search</Button>
      </div>
      {offers && categories.length > 0 && <div className={styles.categories}>
        {categories.map(cat => <Button key={cat} size="sm" aria-pressed={selected.includes(cat)}
          variant={selected.includes(cat) ? 'primary' : 'secondary'}
          onClick={() => setSelected(prev => prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat])}>
          {cat}
        </Button>)}
      </div>}

      {result && (
        <>
          <div style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)' }}>
            Found {result.allFound} {offers ? 'offers' : 'products'} (page {result.page + 1} of {result.allPages || 1})
          </div>
          {result.items.length === 0 ? (
            <div className={styles.emptyState}>{offers ? 'No offers found.' : 'No products found. Try different filters.'}</div>
          ) : (
            <div className={styles.productsGrid}>
              {result.items.map((p) => (
                <ProductCard key={p.id} product={p} onClick={() => navigate(`/shopping/product/${p.id}`)} />
              ))}
            </div>
          )}
          {result.allPages > 1 && (
            <div className={styles.pagination}>
              <Button variant="ghost" size="sm" disabled={page === 0} onClick={() => search(page - 1)}>← Prev</Button>
              <span>Page {page + 1} / {result.allPages}</span>
              <Button variant="ghost" size="sm" disabled={page >= result.allPages - 1} onClick={() => search(page + 1)}>Next →</Button>
            </div>
          )}
        </>
      )}

      {!result && !loading && (
        <div className={styles.emptyState}>{offers ? 'Set filters and click Search to find discounted products.' : 'Enter search criteria and click Search.'}</div>
      )}
    </div>
  )
}

export function ProductCard({ product, onClick }: { product: ProductDto; onClick?: () => void }) {
  const latestPrice = product.prices?.[0]
  const discount = product.discount

  return (
    <div className={styles.productCard} onClick={onClick}>
      <div className={styles.productName}>{product.name}</div>
      <div className={styles.productShop}>{product.shop}</div>
      <div className={styles.productPrices}>
        {latestPrice?.price != null && (
          <span className={styles.currentPrice}>{latestPrice.price.toFixed(2)} PLN</span>
        )}
        {discount != null && discount < 0 && (
          <span className={styles.discount}>{discount.toFixed(1)}%</span>
        )}
        {product.avgPrice != null && (
          <span className={styles.avgPrice}>avg {product.avgPrice.toFixed(2)}</span>
        )}
      </div>
      {product.categories?.length > 0 && (
        <div className={styles.categories}>
          {product.categories.slice(0, 3).map((c) => (
            <span key={c} className={styles.categoryTag}>{c}</span>
          ))}
        </div>
      )}
    </div>
  )
}
