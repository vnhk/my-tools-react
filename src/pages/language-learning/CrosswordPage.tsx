import { ALL_LEVELS } from './levels'
import { LevelFilter } from './LevelFilter'
import { useCallback, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { CrosswordResult, languageLearningApi } from '../../api/languageLearning'
import { Button } from '../../components/ui/Button'
import { useNotification } from '../../components/ui/Notification'
import styles from './CrosswordPage.module.css'

const GRID_SIZE = 15

interface CellState {
    value: string
    correct: boolean | null // null = unchecked
}

export function CrosswordPage() {
    const { showError } = useNotification()
    const { pathname } = useLocation()
    const language = pathname.startsWith('/english') ? 'EN' : 'ES'

    const [levels, setLevels] = useState<string[]>([...ALL_LEVELS])
    const [crossword, setCrossword] = useState<CrosswordResult | null>(null)
    const [cells, setCells] = useState<Record<string, CellState>>({})
    const [loading, setLoading] = useState(false)
    const [score, setScore] = useState<{ correct: number; total: number } | null>(null)
    const inputRefs = useRef<Record<string, HTMLInputElement | null>>({})


    const generate = useCallback(async () => {
        if (levels.length === 0) return
        setLoading(true)
        setScore(null)
        try {
            const res = await languageLearningApi.crossword(language, levels)
            setCrossword(res.data)
            // Build cell map from grid
            const newCells: Record<string, CellState> = {}
            if (res.data.grid) {
                for (let r = 0; r < GRID_SIZE; r++) {
                    for (let c = 0; c < GRID_SIZE; c++) {
                        const ch = res.data.grid[r]?.[c]
                        if (ch && ch !== '\0') {
                            newCells[`${r}-${c}`] = { value: '', correct: null }
                        }
                    }
                }
            }
            setCells(newCells)
        } catch {
            showError('Failed to generate crossword. Try different levels or add more words.')
        } finally {
            setLoading(false)
        }
    }, [language, levels, showError])

    const handleInput = (key: string, val: string) => {
        const ch = val.toUpperCase().slice(-1)
        setCells((prev) => ({ ...prev, [key]: { value: ch, correct: null } }))
        // Focus next active cell
        if (ch) focusNext(key)
    }

    const focusNext = (current: string) => {
        const [r, c] = current.split('-').map(Number)
        for (let col = c + 1; col < GRID_SIZE; col++) {
            const nextKey = `${r}-${col}`
            if (cells[nextKey] !== undefined && inputRefs.current[nextKey]) {
                inputRefs.current[nextKey]?.focus()
                return
            }
        }
        for (let row = r + 1; row < GRID_SIZE; row++) {
            for (let col = 0; col < GRID_SIZE; col++) {
                const nextKey = `${row}-${col}`
                if (cells[nextKey] !== undefined && inputRefs.current[nextKey]) {
                    inputRefs.current[nextKey]?.focus()
                    return
                }
            }
        }
    }

    const checkAnswers = () => {
        if (!crossword) return
        let correct = 0
        let total = 0
        const updated: Record<string, CellState> = {}

        for (const word of crossword.words) {
            for (let i = 0; i < word.word.length; i++) {
                const r = word.horizontal ? word.row : word.row + i
                const c = word.horizontal ? word.col + i : word.col
                const key = `${r}-${c}`
                const expected = word.word[i]
                const userVal = cells[key]?.value ?? ''
                const isCorrect = userVal.toUpperCase() === expected
                total++
                if (isCorrect) correct++
                updated[key] = { value: userVal, correct: isCorrect }
            }
        }
        setCells((prev) => ({ ...prev, ...updated }))
        setScore({ correct, total })
    }

    const revealAll = () => {
        if (!crossword) return
        const updated: Record<string, CellState> = {}
        for (const word of crossword.words) {
            for (let i = 0; i < word.word.length; i++) {
                const r = word.horizontal ? word.row : word.row + i
                const c = word.horizontal ? word.col + i : word.col
                const key = `${r}-${c}`
                updated[key] = { value: word.word[i], correct: true }
            }
        }
        setCells((prev) => ({ ...prev, ...updated }))
    }

    const reset = () => {
        setCells((prev) => {
            const cleared: Record<string, CellState> = {}
            for (const k of Object.keys(prev)) cleared[k] = { value: '', correct: null }
            return cleared
        })
        setScore(null)
    }

    // Build number map for grid
    const wordNumberAt: Record<string, number> = {}
    if (crossword) {
        for (const w of crossword.words) {
            const key = `${w.row}-${w.col}`
            if (!wordNumberAt[key]) wordNumberAt[key] = w.number
        }
    }

    const acrossWords = crossword?.words.filter((w) => w.horizontal) ?? []
    const downWords = crossword?.words.filter((w) => !w.horizontal) ?? []
    const pct = score ? Math.round((score.correct / score.total) * 100) : 0

    return (
        <div className={styles.page}>
            {/* Filters */}
            <div className={styles.filters}>
                <LevelFilter levels={levels} onChange={setLevels} />
            </div>

            <div className={styles.actions}>
                <Button variant="primary" size="sm" onClick={generate}>
                    {loading ? 'Generating…' : 'Generate Crossword'}
                </Button>
                {crossword && (
                    <>
                        <Button variant="secondary" size="sm" onClick={checkAnswers}>Check Answers</Button>
                        <Button variant="danger" size="sm" onClick={revealAll}>Reveal All</Button>
                        <Button variant="ghost" size="sm" onClick={reset}>Reset</Button>
                    </>
                )}
            </div>

            {score && (
                <div className={styles.results}>
                    <div className={styles.score}>{score.correct}/{score.total} ({pct}%)</div>
                    <div className={styles.scoreBar}>
                        <div className={styles.scoreBarFill} style={{ width: `${pct}%` }} />
                    </div>
                    <div style={{ color: 'var(--color-text-secondary)', fontSize: '14px' }}>
                        {pct === 100 ? 'Perfect! 🎉' : pct >= 80 ? 'Almost there! 🌟' : pct >= 50 ? 'Good progress! 💪' : 'Keep trying! 📚'}
                    </div>
                </div>
            )}

            {!crossword && !loading && (
                <div className={styles.empty}>Click <strong>Generate Crossword</strong> to start.</div>
            )}

            {crossword && (
                <div className={styles.gameContainer}>
                    {/* Grid */}
                    <div className={styles.gridWrapper}>
                        <div
                            className={styles.grid}
                            style={{ gridTemplateColumns: `repeat(${GRID_SIZE}, 32px)` }}
                        >
                            {Array.from({ length: GRID_SIZE }, (_, r) =>
                                Array.from({ length: GRID_SIZE }, (_, c) => {
                                    const key = `${r}-${c}`
                                    const isActive = key in cells
                                    const cellState = cells[key]
                                    const num = wordNumberAt[key]
                                    return (
                                        <div
                                            key={key}
                                            className={`${styles.cell} ${isActive
                                                ? `${styles.cellActive} ${cellState?.correct === true ? styles.cellCorrect : ''} ${cellState?.correct === false ? styles.cellIncorrect : ''}`
                                                : styles.cellEmpty}`}
                                        >
                                            {isActive && (
                                                <>
                                                    {num && <span className={styles.cellNumber}>{num}</span>}
                                                    <input
                                                        ref={(el) => { inputRefs.current[key] = el }}
                                                        className={styles.cellInput}
                                                        maxLength={1}
                                                        value={cellState?.value ?? ''}
                                                        onChange={(e) => handleInput(key, e.target.value)}
                                                        onFocus={(e) => e.target.select()}
                                                    />
                                                </>
                                            )}
                                        </div>
                                    )
                                })
                            )}
                        </div>
                    </div>

                    {/* Clues */}
                    <div className={styles.cluesContainer}>
                        <div className={styles.cluesTitle}>Across →</div>
                        {acrossWords.map((w) => (
                            <div key={`across-${w.number}`} className={styles.clueItem}>
                                <span className={styles.clueNumber}>{w.number}.</span>
                                {w.clue} ({w.word.length})
                            </div>
                        ))}
                        <div className={styles.cluesTitle}>Down ↓</div>
                        {downWords.map((w) => (
                            <div key={`down-${w.number}`} className={styles.clueItem}>
                                <span className={styles.clueNumber}>{w.number}.</span>
                                {w.clue} ({w.word.length})
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}
