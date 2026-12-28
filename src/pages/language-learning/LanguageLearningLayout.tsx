import {useLocation} from 'react-router-dom'
import {TabbedLayout} from '../../components/layout/TabNav'
import {FaBook, FaClone, FaPen, FaPuzzlePiece} from 'react-icons/fa'

export function LanguageLearningLayout() {
    const {pathname} = useLocation()
    const base = pathname.startsWith('/english') ? '/english' : '/spanish'
    const lang = base === '/english' ? '🇺🇸 English' : '🇪🇸 Spanish'

    const TABS = [
        {path: `${base}/words`, label: 'Words', icon: FaBook},
        {path: `${base}/flashcards`, label: 'Flashcards', icon: FaClone},
        {path: `${base}/quiz`, label: 'Quiz', icon: FaPen},
        {path: `${base}/crossword`, label: 'Crossword', icon: FaPuzzlePiece},
    ]

    return <TabbedLayout tabs={TABS} label="Language learning" heading={lang}/>
}
