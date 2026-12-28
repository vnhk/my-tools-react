import {TabbedLayout} from '../../components/layout/TabNav'
import {FaBell, FaClipboardList, FaCog, FaFire, FaShoppingCart, FaStore} from 'react-icons/fa'

const TABS = [
    {path: '/shopping/products', label: 'Products', icon: FaShoppingCart},
    {path: '/shopping/best-offers', label: 'Best Offers', icon: FaFire},
    {path: '/shopping/alerts', label: 'Alerts', icon: FaBell},
    {path: '/shopping/shop-config', label: 'Shops', icon: FaStore},
    {path: '/shopping/product-config', label: 'Product Config', icon: FaCog},
    {path: '/shopping/scrap-audit', label: 'Scrap Audit', icon: FaClipboardList},
]

export function ShoppingLayout() {
    return <TabbedLayout tabs={TABS} label="Shopping"/>
}
