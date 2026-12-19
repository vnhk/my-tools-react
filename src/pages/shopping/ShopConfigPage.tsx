import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { ColumnVisibilityChooser } from '../../components/table/ColumnVisibilityChooser'
import { DynamicFormDialog } from '../../components/ui/DynamicFormDialog'
import { useNotification } from '../../components/ui/Notification'
import { useColumnVisibility, type ColumnVisibilityOption } from '../../hooks/useColumnVisibility'
import { shoppingApi, type ShopConfigDto } from '../../api/shopping'
import styles from './shopping.module.css'

const EMPTY: ShopConfigDto = { shopName: '', baseUrl: null }
const TABLE_COLUMNS: ColumnVisibilityOption[] = [
  { key: 'id', label: 'ID' }, { key: 'shopName', label: 'Shop Name' },
  { key: 'baseUrl', label: 'Base URL' }, { key: 'actions', label: 'Actions', required: true },
]

export function ShopConfigPage() {
  const visibility = useColumnVisibility('shopping-shop-config', TABLE_COLUMNS)
  const visibleCount = TABLE_COLUMNS.filter(visibility.isVisible).length
  const { showSuccess, showError } = useNotification()
  const [rows, setRows] = useState<ShopConfigDto[]>([])
  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState<ShopConfigDto>(EMPTY)
  const [loading, setLoading] = useState(false)

  const load = () => {
    shoppingApi.getShopConfigs()
      .then((r) => setRows(r.data))
      .catch(() => showError('Failed to load shops'))
  }

  useEffect(load, [])

  const openCreate = () => { setForm({ ...EMPTY }); setDialogOpen(true) }
  const openEdit = (row: ShopConfigDto) => { setForm({ ...row }); setDialogOpen(true) }

  const handleSave = async () => {
    if (!form.shopName) { showError('Shop name is required'); return }
    setLoading(true)
    try {
      if (form.id) {
        await shoppingApi.updateShopConfig(form.id, form)
      } else {
        await shoppingApi.createShopConfig(form)
      }
      showSuccess('Saved')
      setDialogOpen(false)
      load()
    } catch {
      showError('Failed to save')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this shop?')) return
    try {
      await shoppingApi.deleteShopConfig(id)
      showSuccess('Deleted')
      load()
    } catch {
      showError('Failed to delete')
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <Button variant="primary" size="sm" onClick={openCreate}>+ New Shop</Button>
        <ColumnVisibilityChooser columns={TABLE_COLUMNS} isVisible={visibility.isVisible} onToggle={visibility.toggle} onReset={visibility.reset} />
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              {visibility.isVisible(TABLE_COLUMNS[0]) && <th>ID</th>}
              {visibility.isVisible(TABLE_COLUMNS[1]) && <th>Shop Name</th>}
              {visibility.isVisible(TABLE_COLUMNS[2]) && <th>Base URL</th>}
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={visibleCount} style={{ textAlign: 'center', color: 'var(--color-text-secondary)' }}>No shops configured.</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id}>
                {visibility.isVisible(TABLE_COLUMNS[0]) && <td>{r.id}</td>}
                {visibility.isVisible(TABLE_COLUMNS[1]) && <td style={{ fontWeight: 600 }}>{r.shopName}</td>}
                {visibility.isVisible(TABLE_COLUMNS[2]) && <td><a href={r.baseUrl ?? '#'} target="_blank" rel="noreferrer" style={{ color: 'var(--color-primary)' }}>{r.baseUrl ?? '—'}</a></td>}
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <Button variant="ghost" size="sm" onClick={() => openEdit(r)}>Edit</Button>
                    <Button variant="danger" size="sm" onClick={() => handleDelete(r.id!)}>Delete</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <DynamicFormDialog
        open={dialogOpen}
        title={form.id ? 'Edit Shop' : 'New Shop'}
        onClose={() => setDialogOpen(false)}
        onConfirm={handleSave}
        confirmLabel={loading ? 'Saving...' : 'Save'}
      >
        <div className={styles.formGroup}>
          <div className={styles.formField}>
            <label>Shop Name *</label>
            <input value={form.shopName} onChange={(e) => setForm((f) => ({ ...f, shopName: e.target.value }))} />
          </div>
          <div className={styles.formField}>
            <label>Base URL</label>
            <input value={form.baseUrl ?? ''} onChange={(e) => setForm((f) => ({ ...f, baseUrl: e.target.value || null }))} />
          </div>
        </div>
      </DynamicFormDialog>
    </div>
  )
}
