import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DynamicFormDialog } from '../../components/ui/DynamicFormDialog.tsx'
import { DynamicForm, validateFields } from '../../components/ui/DynamicForm'
import { useNotification } from '../../components/ui/Notification'
import { walletsApi, type Wallet } from '../../api/investments'
import { toPage } from '../../api/crud'
import styles from './AssetsPage.module.css'
import { AssetCard } from './AssetCard.tsx'
import { FaChartLine, FaChartPie, FaMoneyBill, FaPiggyBank, FaPlus, FaUserShield } from 'react-icons/fa'
import { FcDataEncryption } from 'react-icons/fc'
import { calculateValue } from './AssetsPage.tsx'
import {AssetTypeFilter} from './components/AssetTypeFilter'
import {FilteredAssetTotal} from './components/FilteredAssetTotal'


const EMPTY_WALLET: Partial<Wallet> = {
  name: '', description: '', currency: 'PLN', riskLevel: 'Medium Risk', walletType: 'INVESTMENT', compareWithSP500: true,
  enableAutoSnapshot: false,
}

export function WalletListPage() {
  const navigate = useNavigate()
  const { showSuccess, showError } = useNotification()
  const [rows, setRows] = useState<Wallet[]>([])
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editItem, setEditItem] = useState<Partial<Wallet>>(EMPTY_WALLET)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [hiddenTypes, setHiddenTypes] = useState<Set<string>>(() => new Set())
  const typeOptions = [...new Set(rows.map((wallet) => wallet.walletType).filter(Boolean))].sort((a, b) => a.localeCompare(b))
  const visibleRows = rows.filter((wallet) => !hiddenTypes.has(wallet.walletType))

  const load = () => {
    walletsApi
      .getAll({ page: 0, size: 100, sort: 'name', direction: 'ASC'})
      .then((res) => { const p = toPage(res.data); setRows(p.content);})
  }

  const renderIcon = (item: Wallet) => {
    const type = (item.walletType ?? '').toUpperCase().replace(/[\s-]+/g, '_')
    switch (type) {
      case 'PPK':
        return <FaUserShield title="PPK" />
      case 'INVESTMENT_FUND':
      case 'INVESTMENT_FUNDS':
        return <FaChartPie title="Investment Fund" />
      case 'INVESTMENT':
        return <FaChartLine title="Investment" />
      case 'BONDS':
      case 'SAVINGS':
        return <FaPiggyBank title="Savings / Bonds" />
      case 'CASH':
        return <FaMoneyBill title="Cash" />
      case 'CRYPTO':
        return <FcDataEncryption title="Crypto" />
      default:
        return <FaChartLine />
    }
  }

  const formatWalletType = (wt?: string) => {
    if (!wt) return ''
    const normalized = wt.toUpperCase().replace(/[\s-]+/g, '_')
    switch (normalized) {
      case 'INVESTMENT_FUND':
      case 'INVESTMENT_FUNDS':
        return 'Investment Fund'
      case 'INVESTMENT':
        return 'Investment'
      case 'SAVINGS':
        return 'Savings'
      case 'BONDS':
        return 'Bonds'
      case 'PPK':
        return 'PPK'
      case 'CRYPTO':
        return 'Crypto'
      case 'CASH':
        return 'Cash'
      default:
        return wt
    }
  }

  const renderSubtitle = (item: Wallet) => {
    return renderSubtitleBase(item.riskLevel, formatWalletType(item.walletType), item.description)
  }

  const renderSubtitleBase = (riskLevel: string, walletType: string, description: string | null) => {
    return (
      <span>
        {riskLevel}
        {<br />}
        {walletType}
        {<br />}
        {description}
        <br />
      </span>
    )
  }

    const calculateTrend = (item: Wallet) => {
      return item.returnRate;
    };

  useEffect(load, []);

  const handleSave = async () => {
    const errors = validateFields('Wallet', editItem as Record<string, unknown>)
    if (Object.keys(errors).length > 0) { setFormErrors(errors); return }
    try {
      if (editItem.id) {
        await walletsApi.update(editItem.id, editItem)
      } else {
        await walletsApi.create(editItem)
      }
      showSuccess('Saved')
      setDialogOpen(false)
      load()
    } catch {
      showError('Failed to save wallet')
    }
  }

  return (
    <div className={styles.page}>
      <AssetTypeFilter
        label="Wallet types"
        options={typeOptions}
        hiddenTypes={hiddenTypes}
        onToggle={(type) => setHiddenTypes((previous) => {
          const next = new Set(previous)
          if (next.has(type)) next.delete(type)
          else next.add(type)
          return next
        })}
        onToggleAll={(selectAll) => setHiddenTypes(selectAll ? new Set() : new Set(typeOptions))}
      />
      <div className={styles.cardContainer}>
        {visibleRows.map((key) => (
          <AssetCard
            key={key.id}
            icon={renderIcon(key)}
            title={key.name}
            subtitle={renderSubtitle(key)}
            value={calculateValue(key.currentValue, key.currency)}
            trend={calculateTrend(key)}
            onClick={() => {
              navigate(`/invest-track/wallets/${key.id}`)
            }}
          />
        ))}
        <AssetCard
          icon={<FaPlus />}
          title="New Wallet"
          subtitle={renderSubtitleBase('Risk', 'Type', 'Description')}
          value='0zł'
          variant='add'
          onClick={() => {
            setEditItem(EMPTY_WALLET);
            setDialogOpen(true);
          }}
        />
      </div>
      <FilteredAssetTotal items={visibleRows.map(wallet => ({value: wallet.currentValue, currency: wallet.currency}))} />

      <DynamicFormDialog
        open={dialogOpen}
        title={editItem.id ? 'Edit Wallet' : 'New Wallet'}
        onClose={() => setDialogOpen(false)}
        onConfirm={handleSave}
        width="min(90vw, 720px)"
      >
        <DynamicForm
          entityName="Wallet"
          mode={editItem.id ? 'edit' : 'save'}
          values={editItem as Record<string, unknown>}
          onChange={(field, value) => setEditItem((s) => ({ ...s, [field]: value }))}
          errors={formErrors}
        />
      </DynamicFormDialog>
    </div>
  )
}
