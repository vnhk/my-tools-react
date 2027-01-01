import { validateFields } from '../../../api/entityConfig'
import { toggleSet } from '../../../utils/toggleSet'
import { Fragment, useState, type ReactNode } from 'react'
import { FaPlus } from 'react-icons/fa'
import type { createCrudApi } from '../../../api/crud'
import { usePagedRows } from '../../../hooks/usePagedRows'
import { DynamicFormDialog } from '../../../components/ui/DynamicFormDialog'
import { DynamicForm } from '../../../components/ui/DynamicForm'
import { useNotification } from '../../../components/ui/Notification'
import { groupAssets } from '../assetGroups'
import { AssetCard } from '../AssetCard'
import { AssetTypeFilter } from './AssetTypeFilter'
import { AssetAmounts, FilteredAssetTotal } from './FilteredAssetTotal'
import styles from '../AssetsPage.module.css'

interface Asset {
  id: string
  currentValue: number
  returnRate: number
  currency?: string
}

interface AssetListProps<T> {
  api: ReturnType<typeof createCrudApi<T>>
  entity: string
  route: string
  sort: string
  initial: Partial<T>
  label?: string
  addTitle?: string
  addSubtitle: ReactNode
  typeOf: (asset: T) => string
  icon: (asset: T) => ReactNode
  title: (asset: T) => string
  subtitle: (asset: T) => ReactNode
}

const calculateValue = (value: number | null, currency: string) => {
  if (value) {
    if (currency.toUpperCase() == "PLN") {
      return value + "zł";
    } else if (currency.toUpperCase() == "USD") {
      return value + "$";
    } else if (currency.toUpperCase() == "EUR") {
      return value + "e";
    }
  } else {
    return "0zł";
  }
};

export function AssetList<T extends Asset>({
  api, entity, route, sort, initial, label = entity, addTitle = 'New ' + label,
  addSubtitle, typeOf, icon, title, subtitle,
}: AssetListProps<T>) {
  const { showSuccess, showError } = useNotification()
  const { rows, reload, failed } = usePagedRows(api.getAll, { page: 0, size: 100, sort, direction: 'ASC' })
  const [draft, setDraft] = useState<Partial<T> | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [hidden, setHidden] = useState(new Set<string>())
  const { options, groups } = groupAssets(rows, typeOf, hidden)
  const visible = groups.flatMap(group => group.items)

  function toggle(type: string) {
    setHidden(previous => toggleSet(previous, type))
  }

  async function save() {
    if (!draft) return
    const invalid = validateFields(entity, draft)
    if (Object.keys(invalid).length) { setErrors(invalid); return }
    try {
      if (draft.id) await api.update(draft.id, draft)
      else await api.create(draft)
      showSuccess('Saved')
      setDraft(null)
      reload()
    } catch { showError('Failed to save ' + (entity === 'RealEstate' ? 'real estate' : entity.toLowerCase())) }
  }

  return <div className={styles.page}>
    {failed && <p role="alert">Failed to load {label.toLowerCase()} data</p>}
    <AssetTypeFilter label={label + ' types'} options={options} hiddenTypes={hidden} onToggle={toggle}
      onToggleAll={all => setHidden(new Set(all ? [] : options))} />
    <div className={styles.cardContainer}>
      {groups.map(group => (
        <Fragment key={group.type}>
          <div className={styles.typeDivider} role="group" aria-label={group.label + ' totals'}>
            <h3>{group.label}</h3>
            <AssetAmounts items={group.items} />
          </div>
          {group.items.map(row => (
            <AssetCard key={row.id} icon={icon(row)} title={title(row)} subtitle={subtitle(row)}
              value={calculateValue(row.currentValue, row.currency ?? 'PLN')} trend={row.returnRate ?? 0}
              to={'/invest-track/' + route + '/' + row.id} />
          ))}
        </Fragment>
      ))}
      <AssetCard icon={<FaPlus />} title={addTitle} subtitle={addSubtitle} value="0zł"
        onAdd={() => { setErrors({}); setDraft(initial) }} />
    </div>
    <FilteredAssetTotal items={visible} />
    <DynamicFormDialog open={!!draft} title={(draft?.id ? 'Edit ' : 'New ') + label}
      onClose={() => setDraft(null)} onConfirm={save}>
      <DynamicForm entityName={entity} mode={draft?.id ? 'edit' : 'save'} values={draft} errors={errors}
        onChange={(field, value) => setDraft(current => current && ({ ...current, [field]: value }))} />
    </DynamicFormDialog>
  </div>
}
