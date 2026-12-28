import {TabbedLayout} from '../../components/layout/TabNav'
import {FaBullseye, FaScroll} from 'react-icons/fa'

const TABS = [
    {path: '/logs/all', label: 'Logs', icon: FaScroll},
    {path: '/logs/trackers', label: 'Trackers', icon: FaBullseye},
]

export function LogsLayout() {
    return <TabbedLayout tabs={TABS} label="Logs"/>
}
