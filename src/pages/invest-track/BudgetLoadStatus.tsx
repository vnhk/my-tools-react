import {Button} from '../../components/ui/Button'
import {Skeleton, SkeletonRows} from '../../components/ui/Skeleton'
import type {BudgetLoadPhase} from './hooks/useBudgetPeriods'
import tree from './BudgetTreePage.module.css'
import entries from './BudgetEntriesPage.module.css'

interface Props {
    phase: BudgetLoadPhase
    pendingMonths: number
    reload: () => void
    compact?: boolean
}

export function BudgetLoadStatus({phase, pendingMonths, reload, compact}: Props) {
    if (phase === 'complete') return null
    if (phase === 'failed') {
        return <div role="alert">
            Could not load the full period. <Button size="sm" onClick={reload}>Retry</Button>
        </div>
    }
    const label = phase === 'first' ? 'Loading budget' : 'Loading remaining months'
    return (
        <SkeletonRows count={pendingMonths} label={label}
                      className={compact ? entries.pendingMonths : undefined}
                      rowClassName={compact ? `${entries.treeRow} ${entries.monthRow}` : `${tree.monthBlock} ${tree.monthHeader}`}>
            <span className={tree.pendingLabel}>
                <Skeleton shape="circle" width="0.65rem"/>
                <Skeleton width="8rem"/>
            </span>
            <Skeleton width="5.5rem"/>
            {compact
                ? <Skeleton shape="circle" width="1.25rem" className={entries.pendingAction}/>
                : <Skeleton width="4rem" height="1.25rem"/>}
        </SkeletonRows>
    )
}
