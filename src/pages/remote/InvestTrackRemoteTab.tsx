import { commandButton } from './PlaybackControls'
import styles from './RemoteControlPage.module.css'

interface Props {
    connected: boolean
    send: (action: string, data?: Record<string, unknown>) => void
    months: { key: string; label: string }[]
    expandedKeys: string[]
}

// Read-only: navigation + expand/collapse only, nothing here can edit data.
export function InvestTrackRemoteTab({ connected, send, months, expandedKeys }: Props) {
    const btn = commandButton(connected, send)
    return (
        <div className={styles.controls}>
            <div className={styles.section}>
                <div className={styles.row}>
                    {btn('📊 Dashboard', 'NAVIGATE', { url: '/invest-track/dashboard' })}
                    {btn('🌳 Budget Tree', 'NAVIGATE', { url: '/invest-track/budget-tree' })}
                </div>
            </div>

            <div className={styles.section}>
                <div className={styles.row}>
                    {btn('▼ Expand All', 'INVEST_EXPAND_ALL')}
                    {btn('▶ Collapse All', 'INVEST_COLLAPSE_ALL')}
                </div>
            </div>

            {months.length > 0 && (
                <div className={styles.section}>
                    <div className={styles.searchLabel}>Months (open Budget Tree on the TV to see this list)</div>
                    <div className={styles.filterChips}>
                        {months.map((m) => (
                            <button
                                key={m.key}
                                className={expandedKeys.includes(m.key) ? styles.chipActive : styles.chip}
                                disabled={!connected}
                                onClick={() => send('INVEST_TOGGLE_MONTH', { key: m.key })}
                            >
                                {m.label}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}
