import { useIsMobile } from '../../common/hooks/useIsMobile'
import {ReactNode, useEffect, useState} from 'react'
import {NavLink, Outlet, useNavigate} from 'react-router-dom'
import {useAuth} from '../../auth/AuthContext'
import {PocketSidePanel} from './PocketSidePanel'
import {useIsTv} from '../../common/hooks/useIsTv'
import RemoteControlProvider, {NavigationListener, RoomBadge} from './RemoteControlProvider'
import {Button} from '../ui/Button'
import styles from './AppLayout.module.css'

export interface NavItem {
    path: string
    label: string
    icon: ReactNode
}

interface AppLayoutProps {
    navItems: NavItem[]
}

export function AppLayout({navItems}: AppLayoutProps) {
    const {user, logout} = useAuth()
    const navigate = useNavigate()
    const [compact, setCompact] = useState(false)
    const isMobile = useIsMobile()
    const isTv = useIsTv()
    const collapsed = compact || isMobile || isTv
    useEffect(() => {
        if (!isTv) return
        document.body.classList.add('tv-client')
        return () => document.body.classList.remove('tv-client')
    }, [isTv])

    const handleLogout = async () => {
        await logout()
        navigate(isTv ? '/login-tv' : '/login')
    }

    return (
        <div className={`${styles.shell} ${collapsed ? styles.collapsed : ''}`}>
            <aside className={styles.sidebar}>
                <div className={styles.sidebarHeader}>
                    <span className={styles.logo}>{collapsed ? '🛠' : '🛠 My Tools'}</span>
                    {!isMobile && !isTv && (
                        <Button variant="ghost" className={styles.collapseBtn} onClick={() => setCompact(!compact)}
                            aria-expanded={!collapsed} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
                            {collapsed ? '›' : '‹'}
                        </Button>
                    )}
                </div>

                <nav className={styles.nav} aria-label="Main">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            aria-label={item.label} title={collapsed ? item.label : undefined}
                            className={({isActive}) =>
                                `${styles.navItem} ${isActive ? styles.active : ''}`
                            }
                        >
                            <span className={styles.navIcon}>{item.icon}</span>
                            {!collapsed && <span className={styles.navLabel}>{item.label}</span>}
                        </NavLink>
                    ))}
                </nav>

                <div className={styles.sidebarFooter}>
                    {!collapsed && <span className={styles.username}>{user?.username}</span>}
                    <Button variant="ghost" className={styles.logoutBtn} aria-label="Logout" onClick={handleLogout} title="Logout">⏻</Button>
                </div>
            </aside>

            <main className={styles.main}>
                <RemoteControlProvider>
                    <Outlet/>
                    <RoomBadge/>
                    <NavigationListener/>
                </RemoteControlProvider>
            </main>

            <PocketSidePanel/>
        </div>
    )
}
