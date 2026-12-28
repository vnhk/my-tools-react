import { AssetList } from './components/AssetList'
import { type Wallet, walletsApi } from '../../api/investments'
import { FaChartLine, FaChartPie, FaMoneyBill, FaPiggyBank, FaUserShield } from 'react-icons/fa'
import { FcDataEncryption } from 'react-icons/fc'

const EMPTY_WALLET: Partial<Wallet> = {
  name: '', description: '', currency: 'PLN', riskLevel: 'Medium Risk', walletType: 'INVESTMENT', compareWithSP500: true,
  enableAutoSnapshot: false,
}


export function WalletListPage() {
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

  return <AssetList<Wallet> api={walletsApi} entity="Wallet" route="wallets" sort="name" initial={EMPTY_WALLET}
    addSubtitle={renderSubtitleBase('Risk', 'Type', 'Description')} typeOf={row => row.walletType} title={row => row.name}
    icon={renderIcon} subtitle={renderSubtitle} />
}
