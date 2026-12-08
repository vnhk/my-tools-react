import {useEffect, useRef} from 'react'
import {useLocation} from 'react-router-dom'
import {reportClientLog} from './clientLogs'

export function NavigationDiagnostics() {
    const {pathname} = useLocation()
    const lastReportedPath = useRef<string | null>(null)

    useEffect(() => {
        if (lastReportedPath.current === pathname) return
        lastReportedPath.current = pathname
        reportClientLog('navigation.page-opened', {path: pathname}, 'DEBUG')
    }, [pathname])

    return null
}
