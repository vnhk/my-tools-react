import {localDate} from '../../utils/localDate'
import {apiError} from '../../api/errors'
import {useNotification} from "../../components/ui/Notification.tsx";
import {useEffect, useMemo, useState} from "react";
import {budgetEntriesApi, BudgetEntry} from "../../api/investments.ts";
import {getEditFormFields, validateFields} from "../../api/entityConfig.ts";
import styles from "./BudgetEntriesPage.module.css";
import {DynamicFormDialog} from '../../components/ui/DynamicFormDialog.tsx'
import {DynamicForm} from '../../components/ui/DynamicForm'
import {getCategoryIcon} from './components/categoryIcon'
import {fmt, toPln} from './budgetAnalytics'
import {toggleSet} from '../../utils/toggleSet'
import {ScanReceipt} from "./ScanReceipt";
import {BudgetEntryDialog} from './components/BudgetEntryDialog'
import {newBudgetEntry} from './budgetDraft'
import {deleteBudgetEntries} from './deleteBudgetEntries'
import {useEntityConfig} from '../../hooks/useEntityConfig'
import {Button} from '../../components/ui/Button'
import {Checkbox} from '../../components/fields/Checkbox'
import {TextField} from '../../components/fields/TextField'
import {SelectField} from '../../components/fields/SelectField'
import type React from "react";
import {LuBanknote, LuCreditCard, LuLandmark} from "react-icons/lu";

function monthToDefaultDate(k: string): string {
    const {month, year} = parseMonthKey(k)
    const now = new Date()
    if (now.getFullYear() === year && now.getMonth() + 1 === month)
        return localDate(now)
    return localDate(new Date(year, month, 0))
}

const PAYMENT_ICONS: Record<string, React.ReactNode> = {
    Cash: <LuBanknote title="Cash" />,
    Card: <LuCreditCard title="Card" />,
    Transfer: <LuLandmark title="Transfer" />
}

function parseMonthKey(k: string) {
    const [m, y] = k.split('-')
    return {month: parseInt(m), year: parseInt(y)}
}

function formatMonthKey(k: string): string {
    const {month, year} = parseMonthKey(k)
    return `${MONTH_NAMES[month - 1]} ${year}`
}

interface MonthGroup {
    key: string;
    label: string;
    balance: number;
    categories: CategoryGroup[]
}

function monthKey(e: BudgetEntry): string {
    if (!e.entryDate) return '0-0'
    const [y, m] = e.entryDate.split('-')
    return `${parseInt(m)}-${y}`
}

// ── Shared types & helpers ────────────────────────────────────────────────────

interface CategoryGroup {
    name: string;
    balance: number;
    items: BudgetEntry[]
}


const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
]

// ── Budget Tree Tab ───────────────────────────────────────────────────────────

interface TreeTabProps {
    entries: BudgetEntry[]
    categories: string[]
    loadStatus: React.ReactNode
    complete: boolean
    onReload: () => void
}


function buildTree(entries: BudgetEntry[]): MonthGroup[] {
    const byMonth: Record<string, BudgetEntry[]> = {}
    for (const e of entries) {
        const k = monthKey(e)
        ;(byMonth[k] ??= []).push(e)
    }
    const sortedKeys = Object.keys(byMonth).sort((a, b) => {
        const pa = parseMonthKey(a), pb = parseMonthKey(b)
        return pb.year !== pa.year ? pb.year - pa.year : pb.month - pa.month
    })
    return sortedKeys.map(key => {
        const byCat: Record<string, BudgetEntry[]> = Object.create(null)
        for (const e of byMonth[key]) {
            const cat = e.category || 'Uncategorized'
            ;(byCat[cat] ??= []).push(e)
        }
        let monthBalance = 0
        const categories: CategoryGroup[] = Object.entries(byCat).map(([name, items]) => {
            let bal = 0
            for (const item of items) {
                const pln = toPln(Number(item.value), item.currency ?? 'PLN')
                bal += item.entryType === 'Income' ? pln : -pln
            }
            monthBalance += bal
            return {name, balance: bal, items}
        })
        return {key, label: formatMonthKey(key), balance: monthBalance, categories}
    })
}


function BudgetAmount({value, currency, income}: {value: number, currency?: string, income: boolean}) {
    return <span className={`${styles.colAmount} ${income ? styles.income : styles.expense}`}>
        {income ? '' : '−'}{fmt(value, currency)}
    </span>
}

function BudgetRow({item, selected, onToggle}: {item: BudgetEntry, selected: boolean, onToggle: () => void}) {
    return <div className={`${styles.treeRow} ${styles.itemRow} ${selected ? styles.itemSelected : ''}`} onClick={onToggle}>
        <span className={styles.colName}><span className={styles.itemIndent}/>{item.name}</span>
        <BudgetAmount income={item.entryType === 'Income'} value={Number(item.value)} currency={item.currency ?? 'PLN'}/>
        <span className={styles.colPayment}>{PAYMENT_ICONS[item.paymentMethod ?? ''] ?? item.paymentMethod}</span>
        <span className={styles.colDate}>{item.entryDate?.slice(5).replace('-', '.')}</span>
        <span className={styles.colNotes}>{item.notes}</span>
        <span className={styles.colNotes} title={item.tags ?? undefined}>{item.tags}</span>
        <span className={styles.colCheck} onClick={event => event.stopPropagation()}>
            <Checkbox aria-label={`Select ${item.name}`} checked={selected} onChange={onToggle}/>
        </span>
    </div>
}

function BudgetGroup({label, balance, category, expanded, onToggle, onAdd}: {
    label: string
    balance: number
    category?: boolean
    expanded: boolean
    onToggle: () => void
    onAdd: () => void
}) {
    return <div className={`${styles.treeRow} ${category ? styles.catRow : styles.monthRow}`} onClick={onToggle}>
        <Button size="sm" variant="ghost" className={styles.groupLabel} aria-expanded={expanded}>
            {category && <span className={styles.catIndent}/>}
            <span className={styles.chevron} aria-hidden="true">{expanded ? '▼' : '▶'}</span>
            {category && getCategoryIcon(label)}
            {label}
        </Button>
        <BudgetAmount value={balance} income={balance >= 0}/>
        <span className={styles.colCheck}>
            <Button size="sm" aria-label={`Add entry to ${label}`} onClick={event => {
                event.stopPropagation()
                onAdd()
            }}>+</Button>
        </span>
    </div>
}

export function BudgetTreeTab({entries, categories, onReload, complete, loadStatus}: TreeTabProps) {
    const {showSuccess, showError} = useNotification()
    useEntityConfig('BudgetEntry')

    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
    const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set())
    const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set())

    const [draft, setDraft] = useState<Partial<BudgetEntry> | null>(null)
    const [bulkEditOpen, setBulkEditOpen] = useState(false)
    const [bulkEditField, setBulkEditField] = useState('')
    const [bulkEditValue, setBulkEditValue] = useState<unknown>(null)
    const [bulkEditItems, setBulkEditItems] = useState<Array<BudgetEntry>>([])

    const [copyOpen, setCopyOpen] = useState(false)
    const [copyDate, setCopyDate] = useState('')

    const [moveOpen, setMoveOpen] = useState(false)
    const [moveDate, setMoveDate] = useState('')
    const [moveCategory, setMoveCategory] = useState('')

    const tree = useMemo(() => buildTree(entries), [entries])

    useEffect(() => {
        if (!entries.length) setSelectedIds(previous => previous.size ? new Set() : previous)
    }, [entries.length])

    const firstKey = tree[0]?.key
    useEffect(() => {
        if (firstKey) setExpandedMonths(previous => previous.size ? previous : new Set([firstKey]))
    }, [firstKey])

    const expandAll = () => {
        setExpandedMonths(new Set(tree.map(m => m.key)))
        const cats = new Set<string>()
        tree.forEach(m => m.categories.forEach(c => cats.add(`${m.key}::${c.name}`)))
        setExpandedCats(cats)
    }

    const collapseAll = () => {
        setExpandedMonths(new Set());
        setExpandedCats(new Set())
    }

    const bulkUpdateFields = getEditFormFields('BudgetEntry').filter(({field}) => field !== 'id')
    const openAdd = (date = localDate(), category?: string) =>
        setDraft(newBudgetEntry({entryDate: date, category: category || null, tags: '', notes: ''}))

    const openEdit = () => {
        const selected = entries.find(entry => selectedIds.has(entry.id))
        if (selected) setDraft(selected)
    }

    const openBulkUpdate = () => {
        const selected = entries.filter(entry => selectedIds.has(entry.id))
        if (!selected.length) return
        setBulkEditItems(selected)
        setBulkEditField('')
        setBulkEditValue(null)
        setBulkEditOpen(true)
    }

    const handleBulkSave = async () => {
        if (!bulkUpdateFields.some(({field}) => field === bulkEditField)) return showError('Select a field')
        const updatedItems = bulkEditItems.map(item => ({...item, [bulkEditField]: bulkEditValue}))
        for (const item of updatedItems) {
            const errors = validateFields('BudgetEntry', item, 'edit')
            const message = Object.values(errors)[0]
            if (message) return showError(message)
        }

        try {
            for (const item of updatedItems) await budgetEntriesApi.update(item.id, item)

            showSuccess(`Updated ${updatedItems.length} item(s)`)
            setBulkEditOpen(false)
            setBulkEditItems([])
            setSelectedIds(new Set())
            onReload()

        } catch (error) {
            showError(apiError(error, 'Failed to save'))
        }
    }

    const handleDelete = async () => {
        let confirmed = false
        try {
            const count = await deleteBudgetEntries([...selectedIds], message => {
                confirmed = window.confirm(message)
                return confirmed
            })
            if (!count) return
            showSuccess(`Deleted ${count} item(s)`)
        } catch {
            showError(confirmed ? 'Could not delete all selected entries.' : 'Could not check attachments. Nothing was deleted.')
        } finally {
            if (confirmed) {
                setSelectedIds(new Set())
                onReload()
            }
        }
    }

    const handleCopy = async () => {
        if (!copyDate) return showError('Select a new date')
        try {
            for (const id of selectedIds) {
                const e = entries.find(x => x.id === id)
                if (e) await budgetEntriesApi.create({...e, id: undefined, entryDate: copyDate})
            }
            showSuccess('Copied')
            setCopyOpen(false)
            setCopyDate('')
            onReload()
        } catch {
            showError('Failed to copy')
        }
    }

    const handleMove = async () => {
        if (!moveDate && !moveCategory.trim()) return showError('Enter a new date or category')
        try {
            for (const id of selectedIds) {
                const e = entries.find(x => x.id === id)
                if (!e) continue
                const upd: Partial<BudgetEntry> = {...e}
                if (moveDate) upd.entryDate = moveDate
                if (moveCategory.trim()) upd.category = moveCategory.trim()
                await budgetEntriesApi.update(id, upd)
            }
            showSuccess('Moved')
            setMoveOpen(false)
            setMoveDate('')
            setMoveCategory('')
            setSelectedIds(new Set())
            onReload()
        } catch {
            showError('Failed to move')
        }
    }

    const has = selectedIds.size > 0
    const single = selectedIds.size === 1

    return (
        <div className={styles.treeTabWrap}>
            {/* Toolbar */}
            <div className={styles.toolbar}>
                <Button size="sm" onClick={expandAll}>Expand All</Button>
                <Button size="sm" onClick={collapseAll}>Collapse All</Button>
                <Button size="sm" variant="danger" disabled={!has} onClick={handleDelete}>Delete</Button>
                <Button size="sm" disabled={!has} onClick={openBulkUpdate}>Bulk Update</Button>
                <Button size="sm" disabled={!has} onClick={() => { setCopyDate(''); setCopyOpen(true) }}>Copy</Button>
                <Button size="sm" disabled={!single} onClick={openEdit}>Edit</Button>
                <Button size="sm" disabled={!has} onClick={() => {
                    setMoveDate('')
                    setMoveCategory('')
                    setMoveOpen(true)
                }}>Move</Button>
                <span><ScanReceipt categories={categories} onReload={onReload}/></span>
                <Button size="sm" variant="primary" onClick={() => openAdd()}>+ New Entry</Button>
            </div>

            {/* Tree */}
            <div className={styles.treeWrap}>
                {/* Header */}
                <div className={`${styles.treeRow} ${styles.treeHeader}`}>
                    <span className={styles.colName}>Name</span>
                    <span className={styles.colAmount}>Amount</span>
                    <span className={styles.colPayment}>Payment</span>
                    <span className={styles.colDate}>Date</span>
                    <span className={styles.colNotes}>Notes</span>
                    <span className={styles.colNotes}>Tags</span>
                    <span className={styles.colCheck}/>
                </div>

                {complete && tree.length === 0 && <div className={styles.stateMsg}>No entries</div>}

                {tree.map(month => {
                    const mExp = expandedMonths.has(month.key)
                    return (
                        <div key={month.key}>
                            <BudgetGroup label={month.label} balance={month.balance} expanded={mExp}
                                onToggle={() => setExpandedMonths(toggleSet(expandedMonths, month.key))}
                                onAdd={() => openAdd(monthToDefaultDate(month.key))}/>
                            {mExp && month.categories.map(cat => {
                                const ck = `${month.key}::${cat.name}`
                                const cExp = expandedCats.has(ck)
                                return (
                                    <div key={ck}>
                                        <BudgetGroup category label={cat.name} balance={cat.balance} expanded={cExp}
                                            onToggle={() => setExpandedCats(toggleSet(expandedCats, ck))}
                                            onAdd={() => openAdd(monthToDefaultDate(month.key), cat.name)}/>
                                        {cExp && cat.items.map(item => (
                                            <BudgetRow key={item.id} item={item} selected={selectedIds.has(item.id)}
                                                onToggle={() => setSelectedIds(ids => toggleSet(ids, item.id))}/>
                                        ))}
                                    </div>
                                )
                            })}
                        </div>
                    )
                })}
                {loadStatus}
            </div>

            {/* Dialogs */}
            {draft && <BudgetEntryDialog initial={draft} categories={categories} onClose={() => setDraft(null)}
                onSaved={() => { setSelectedIds(new Set()); onReload() }} />}

            <DynamicFormDialog open={bulkEditOpen} title="Bulk Update"
                onClose={() => setBulkEditOpen(false)} onConfirm={handleBulkSave}>
                <SelectField id="entry-bulk-update-field-list" label="Field" value={bulkEditField}
                    placeholder="Select a field"
                    options={bulkUpdateFields.map(f => ({value: f.field, label: f.displayName}))}
                    onChange={({target}) => {
                        setBulkEditField(target.value)
                        setBulkEditValue(target.value === 'isRecurring' ? false : null)
                    }} />
                {bulkEditField && <>
                    <div>Current values</div>
                    {bulkEditItems.map(item => (
                        <div key={item.id}>{String(item[bulkEditField as keyof BudgetEntry] ?? '—')}</div>
                    ))}
                    <DynamicForm entityName="BudgetEntry" mode="edit" values={{[bulkEditField]: bulkEditValue}}
                        dynamicOptions={{category: categories}} onChange={(_, value) => setBulkEditValue(value)}
                        skip={['id', ...bulkUpdateFields.filter(f => f.field !== bulkEditField).map(f => f.field)]} />
                </>}
            </DynamicFormDialog>
            <DynamicFormDialog open={copyOpen} title="Copy to date" onClose={() => setCopyOpen(false)} onConfirm={handleCopy}>
                <TextField type="date" label="New date" value={copyDate} onChange={e => setCopyDate(e.target.value)}/>
            </DynamicFormDialog>
            <DynamicFormDialog open={moveOpen} title="Move entries" onClose={() => setMoveOpen(false)} onConfirm={handleMove}>
                <TextField type="date" label="New date (leave empty to keep)" value={moveDate}
                    onChange={e => setMoveDate(e.target.value)}/>
                <TextField label="New category (leave empty to keep)" list="move-cats" value={moveCategory}
                    onChange={e => setMoveCategory(e.target.value)}/>
                <datalist id="move-cats">{categories.map(c => <option key={c} value={c}/>)}</datalist>
            </DynamicFormDialog>
        </div>
    )
}
