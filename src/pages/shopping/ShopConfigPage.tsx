import { TextField } from '../../components/fields/TextField'
import { shoppingApi, type ShopConfigDto } from '../../api/shopping'
import { ConfigTable } from './ConfigTable'

export function ShopConfigPage() {
  return <ConfigTable<ShopConfigDto> label="Shop" tableId="shopping-shop-config" empty="No shops configured."
    initial={{ shopName: '', baseUrl: null }} validate={row => row.shopName ? undefined : 'Shop name is required'}
    load={shoppingApi.getShopConfigs} update={shoppingApi.updateShopConfig}
    create={shoppingApi.createShopConfig} remove={shoppingApi.deleteShopConfig}
    columns={[
      { key: 'id', label: 'ID', render: row => row.id },
      { key: 'shopName', label: 'Shop Name', render: row => <strong>{row.shopName}</strong> },
      { key: 'baseUrl', label: 'Base URL', render: row => <a href={row.baseUrl ?? '#'} target="_blank"
        rel="noreferrer" style={{ color: 'var(--color-primary)' }}>{row.baseUrl ?? '—'}</a> },
    ]}>
    {(form, change) => <>
      <TextField label="Shop Name *" value={form.shopName} onChange={e => change({ shopName: e.target.value })} />
      <TextField label="Base URL" value={form.baseUrl ?? ''} onChange={e => change({ baseUrl: e.target.value || null })} />
    </>}
  </ConfigTable>
}
