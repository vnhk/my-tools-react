import { Link, NavLink, Outlet, useMatch, useResolvedPath } from 'react-router-dom'
import { IconType } from 'react-icons'
import styles from './TabNav.module.css'

export interface TabNavItem {
    path: string
    label: string
    icon?: IconType
    /** Allow a group tab to stay selected on its child routes. */
    active?: boolean
}

interface TabNavProps {
    tabs: TabNavItem[]
    label?: string
    className?: string
}

export function TabNav({tabs, label, className}: TabNavProps) {
    return (
        <nav aria-label={label} className={[styles.nav, className].filter(Boolean).join(' ')}>
            {tabs.map(({path, label, icon: Icon, active}) => {
                const tabClass = (selected: boolean) => selected ? styles.tab + ' ' + styles.active : styles.tab
                const content = <>{Icon && <span className={styles.icon}><Icon aria-hidden /></span>}{label}</>
                return active === undefined ? (
                    <NavLink key={path} to={path} end className={({isActive}) => tabClass(isActive)}>
                        {content}
                    </NavLink>
                ) : (
                    <Link key={path} to={path} aria-current={active ? 'true' : undefined} className={tabClass(active)}>
                        {content}
                    </Link>
                )
            })}
        </nav>
    )
}

export function TabbedLayout({tabs, label, heading}: TabNavProps & {heading?: string}) {
    const root = useResolvedPath('.')
    const atIndex = useMatch(root.pathname)
    const items = atIndex ? tabs.map((tab, index) => ({...tab, active: index === 0})) : tabs
    return (
        <div className={styles.layout}>
            {heading && <div className={styles.heading}>{heading}</div>}
            <TabNav tabs={items} label={label}/>
            <Outlet/>
        </div>
    )
}
