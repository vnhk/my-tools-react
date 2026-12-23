import {Button} from '../../components/ui/Button'
import type {BudgetLoadPhase} from './hooks/useBudgetPeriods'

export function BudgetLoadStatus({phase, reload}: {phase: BudgetLoadPhase, reload: () => void}) {
    if (phase === 'complete') return null
    if (phase === 'failed') {
        return <div role="alert">
            Could not load the full period. <Button size="sm" onClick={reload}>Retry</Button>
        </div>
    }
    return <span role="status">{phase === 'first' ? 'Loading…' : 'Loading remaining months…'}</span>
}
