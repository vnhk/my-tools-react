import {TabbedLayout} from '../../components/layout/TabNav'
import {FaBook, FaRegBookmark} from 'react-icons/fa'

const TABS = [
    {path: '/ebook/words', label: 'Not Learned Words', icon: FaRegBookmark},
    {path: '/ebook/ebooks', label: 'Ebooks', icon: FaBook},
]

export function EbookLayout() {
    return <TabbedLayout tabs={TABS} label="Ebook"/>
}
