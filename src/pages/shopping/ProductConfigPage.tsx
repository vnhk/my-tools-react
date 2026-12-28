import { useCallback, useState } from 'react'
import { shoppingApi, type ProductConfigDto } from '../../api/shopping'
import { usePagedRows } from '../../hooks/usePagedRows'
import { SelectField } from '../../components/fields/SelectField'
import { TextField } from '../../components/fields/TextField'
import { ConfigTable } from './ConfigTable'
import styles from './shopping.module.css'

const EMPTY: ProductConfigDto = {
  name: '', url: null, minPrice: null, maxPrice: null,
  scrapTime: null, categories: [], shopId: null, shopName: null,
}

export function ProductConfigPage() {
  const [filter, setFilter] = useState<number>()
  const load = useCallback(() => shoppingApi.getProductConfigs(filter), [filter])
  const { rows: shops } = usePagedRows(shoppingApi.getShopConfigs, {})
  const options = shops.map(shop => ({ value: shop.id!, label: shop.shopName }))
  return <ConfigTable<ProductConfigDto> label="Config" tableId="shopping-product-configs" empty="No configs."
    initial={EMPTY} validate={row => row.name ? undefined : 'Name is required'}
    load={load} update={shoppingApi.updateProductConfig}
    create={shoppingApi.createProductConfig} remove={shoppingApi.deleteProductConfig}
    filter={<SelectField label="Filter by shop" options={options} placeholder="All shops" value={filter}
      onChange={e => setFilter(e.target.value ? Number(e.target.value) : undefined)} />}
    columns={[
      { key: 'name', label: 'Name', render: row => <strong>{row.name}</strong> },
      { key: 'shop', label: 'Shop', render: row => row.shopName ?? '—' },
      { key: 'scrapTime', label: 'Scrap Time', render: row => row.scrapTime ?? '—' },
      { key: 'priceRange', label: 'Price Range', render: row => (row.minPrice ?? '—') + ' – ' + (row.maxPrice ?? '—') },
      { key: 'categories', label: 'Categories', render: row => row.categories?.join(', ') || '—' },
    ]}>
    {(form, change) => <>
      <div className={styles.formRow}>
        <TextField label="Name *" value={form.name} onChange={e => change({ name: e.target.value })} />
        <SelectField label="Shop" value={form.shopId ?? ''} placeholder="— Select —" options={options}
          onChange={e => change({ shopId: e.target.value ? Number(e.target.value) : null })} />
      </div>
      <TextField label="URL" value={form.url ?? ''} onChange={e => change({ url: e.target.value || null })} />
      <div className={styles.formRow}>
        {(['minPrice', 'maxPrice'] as const).map(key => <TextField key={key} type="number"
          label={key === 'minPrice' ? 'Min Price' : 'Max Price'} value={form[key] ?? ''}
          onChange={e => change({ [key]: e.target.value === '' ? null : Number(e.target.value) })} />)}
        <TextField label="Scrap Time (HH:MM)" value={form.scrapTime ?? ''} placeholder="09:00"
          onChange={e => change({ scrapTime: e.target.value || null })} />
      </div>
      <TextField label="Categories (comma-separated)" defaultValue={form.categories?.join(', ') ?? ''}
        onChange={e => change({ categories: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} />
    </>}
  </ConfigTable>
}
