import {useMemo, useState} from 'react'
import type {AssetSnapshot, ValuationApi, WalletSnapshot} from '../../../api/investments'
import {DataTable, type Column} from '../../../components/table/DataTable'
import {TextField} from '../../../components/fields/TextField'
import {DynamicFormDialog} from '../../../components/ui/DynamicFormDialog'
import {useNotification} from '../../../components/ui/Notification'
import {useTableActions} from '../../../hooks/useTableActions'
import {useTableState} from '../../../hooks/useTableState'
import {localDate} from '../../../utils/localDate'
import {snapshotDates} from '../snapshotDates'
import {evaluateSnapshotExpression} from '../snapshotExpressions'
import {ExpressionNumberField} from './ExpressionNumberField'
import {SnapshotHistory} from './SnapshotHistory'

interface Props<T extends AssetSnapshot | WalletSnapshot> {
    id: string
    tableId: string
    api: Pick<ValuationApi<unknown, T>, 'createSnapshot' | 'updateSnapshot' | 'deleteSnapshot'>
    columns: Column<T>[]
    fields: {key: keyof T & string, label: string, hint?: string}[]
    snapshots: T[]
    loading: boolean
    reload: () => void
    pinnedRows?: T[]
    currency?: string
    defaults: (latest?: T) => Partial<T>
}

export function SnapshotTable<T extends AssetSnapshot | WalletSnapshot>({
    id, tableId, api, columns, fields, snapshots, loading, reload, pinnedRows, currency, defaults,
}: Props<T>) {
    const {showSuccess, showError} = useNotification()
    const table = useTableState({sortBy: 'snapshotDate', sortDir: 'desc'}, tableId)
    const {page, pageSize, sortBy, sortDir} = table
    const {rows, chronological} = useMemo(() => snapshotDates(snapshots, {page, pageSize, sortBy, sortDir}),
        [snapshots, page, pageSize, sortBy, sortDir])
    const [draft, setDraft] = useState<Partial<T> | null>(null)
    const [expressions, setExpressions] = useState<Record<string, string | number>>({})

    function open(item: Partial<T>) {
        setExpressions({})
        setDraft(item)
    }

    const actions = useTableActions<T>({
        onEdit: open,
        onDelete: async selected => {
            for (const row of selected) await api.deleteSnapshot(id, row.id)
        },
        onRefresh: reload,
    })

    async function save() {
        if (!draft?.snapshotDate) return showError('Snapshot date is required')
        const values = {...draft}
        try {
            for (const [field, value] of Object.entries(expressions)) {
                Object.assign(values, {[field]: evaluateSnapshotExpression(String(value))})
            }
        } catch (error) {
            return showError(error instanceof Error ? error.message : 'Check the calculation')
        }
        try {
            if (draft.id) await api.updateSnapshot(id, draft.id, values)
            else await api.createSnapshot(id, values)
            showSuccess('Saved')
            setDraft(null)
            reload()
        } catch {
            showError('Failed to save snapshot')
        }
    }

    const title = currency !== undefined ? 'Snapshot' : 'Valuation Snapshot'
    return <>
        <SnapshotHistory snapshots={chronological} portfolio={currency !== undefined} currency={currency}/>
        <DataTable key={`${page}-${pageSize}-${sortBy}-${sortDir}`} tableId={tableId}
            columns={columns} rows={rows} pinnedRows={pinnedRows}
            rowKey={row => row.id} loading={loading} totalElements={snapshots.length} {...table.pagingProps}
            onSort={key => { table.setPage(0); table.toggleSort(key) }}
            actions={actions} onRowClick={open} addLabel="Add Snapshot"
            onAdd={() => open({...defaults(chronological[chronological.length - 1]), snapshotDate: localDate()})}/>
        {draft && <DynamicFormDialog open width="560px" title={`${draft.id ? 'Edit' : 'New'} ${title}`}
            onClose={() => setDraft(null)} onConfirm={save}>
            <TextField label="Snapshot Date" type="date" value={draft.snapshotDate ?? ''}
                onChange={event => setDraft({...draft, snapshotDate: event.target.value})}/>
            {fields.map(({key, label, hint}) => (
                <ExpressionNumberField key={key} label={label} hint={hint} value={expressions[key] ?? Number(draft[key] ?? 0)}
                    onChange={value => setExpressions(current => ({...current, [key]: value}))}/>
            ))}
            <TextField label="Notes" value={draft.notes ?? ''}
                onChange={event => setDraft({...draft, notes: event.target.value})}/>
        </DynamicFormDialog>}
    </>
}
