import {ImageScanButton} from '../../components/fields/FilePickerButton'
import {Button} from '../../components/ui/Button'
import {TextField} from '../../components/fields/TextField'
import {budgetDate} from './hooks/budgetPeriods'
import {saveReceipt} from './hooks/saveReceipt'
import {apiError} from '../../api/errors'
import {useNotification} from "../../components/ui/Notification.tsx";
import {useState} from "react";
import {budgetEntriesApi, BudgetEntry} from "../../api/investments.ts";
import {validateFields} from "../../api/entityConfig.ts";
import {DynamicFormDialog} from "../../components/ui/DynamicFormDialog.tsx";
import {DynamicForm} from "../../components/ui/DynamicForm";
import styles from "./BudgetEntriesPage.module.css";
import {LuChevronLeft, LuChevronRight, LuBan, LuCheck, LuScanLine} from 'react-icons/lu';

interface ScanReceiptProps {
    categories: string[]
    onReload: () => void
}

interface ScannedItem {
    entry: Partial<BudgetEntry>
    skipped: boolean
    errors: Record<string, string>
}

export function ScanReceipt({categories, onReload}: ScanReceiptProps) {
    const {showSuccess, showError} = useNotification()

    const [receiptFile, setReceiptFile] = useState<File | null>(null)
    const [items, setItems] = useState<ScannedItem[]>([])
    const [currentIndex, setCurrentIndex] = useState(0)

    function close() {
        setItems([])
        setCurrentIndex(0)
        setReceiptFile(null)
    }

    async function scan(image: string, file: File) {
        try {
            const {data} = await budgetEntriesApi.scanReceipt(image, budgetDate(new Date()))
            if (!Array.isArray(data) || !data.length) return showError('No items found on the receipt')
            setItems(data.map(entry => ({entry, skipped: false, errors: {}})))
            setReceiptFile(file)
            setCurrentIndex(0)
            showSuccess(`Successfully scanned ${data.length} items`)
        } catch { showError('Failed to scan receipt') }
    }

    const updateCurrentField = (field: string, value: unknown) => {
        setItems(prev => prev.map((item, idx) => {
            if (idx !== currentIndex) return item
            const updatedEntry = {...item.entry, [field]: value}
            const updatedErrors = {...item.errors}
            delete updatedErrors[field]
            return {
                ...item,
                entry: updatedEntry,
                errors: updatedErrors
            }
        }))
    }

    const toggleCurrentSkip = () => {
        setItems(prev => prev.map((item, idx) => {
            if (idx !== currentIndex) return item
            return {
                ...item,
                skipped: !item.skipped,
                errors: {}
            }
        }))
    }

    const handleSaveAll = async () => {
        if (!receiptFile) return
        const active = items.filter(item => !item.skipped)
        if (!active.length) return showError('No entries to save (all items are skipped)')

        const updatedItems = items.map(item => {
            if (item.skipped) return item
            const errors = validateFields('BudgetEntry', item.entry, 'save')
            if (!item.entry.category?.trim()) errors.category = 'Category is required'
            return {...item, errors}
        })
        const invalid = updatedItems.findIndex(item => !item.skipped && Object.keys(item.errors).length)
        if (invalid >= 0) {
            setItems(updatedItems)
            setCurrentIndex(invalid)
            return showError(`Please fix validation errors on entry ${invalid + 1}`)
        }

        const result = await saveReceipt(active.map(item => item.entry), receiptFile)
        if (!result.ok) {
            if (result.saved) {
                const confirmed = new Set(active.slice(0, result.saved))
                const remaining = items.filter(item => !confirmed.has(item))
                setItems(remaining)
                setCurrentIndex(remaining.findIndex(item => !item.skipped))
                onReload()
            }
            const message = apiError(result.error, 'Failed to save scanned entries')
            return showError(`${result.saved} of ${active.length} saved. ${message}`)
        }
        const skipped = items.length - active.length
        showSuccess(`Saved ${active.length} entry/entries${skipped ? ' (' + skipped + ' skipped)' : ''}`)
        close()
        onReload()
    }

    const current = items[currentIndex]
    const activeCount = items.filter(i => !i.skipped).length
    const totalCount = items.length

    return (
        <div className={styles.treeTabWrap}>
            <ImageScanButton onScan={scan}><LuScanLine size={14} /> Scan Receipt</ImageScanButton>
            {/* Scan result dialog */}
            <DynamicFormDialog
                open={items.length > 0}
                title={`Receipt Items (${currentIndex + 1} of ${totalCount})`}
                confirmLabel={
                    activeCount > 0
                        ? `Save ${activeCount} ${activeCount === 1 ? 'Entry' : 'Entries'}`
                        : "No entries to save"
                }
                leftAdditionalButton={
                    <span style={{fontSize: '12px', color: 'var(--color-text-secondary)'}}>
                        To save: <strong style={{color: 'var(--color-text-primary)'}}>{activeCount}</strong> / {totalCount}
                    </span>
                }
                onClose={close}
                onConfirm={handleSaveAll}
                width="min(90vw, 760px)">
                {current && (
                    <div className={styles.dialogField} style={{maxHeight: '65vh', overflowY: 'auto'}}>
                        {receiptFile && (
                            <p style={{fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)'}}>
                                The scanned receipt will be attached to each saved entry.
                            </p>
                        )}
                        {/* Stepper / Navigation controls */}
                        <div className={styles.scanNavRow}>
                            <div className={styles.scanNavLeft}>
                                <Button size="sm" onClick={() => setCurrentIndex(i => i - 1)}
                                    disabled={currentIndex === 0} title="Previous item">
                                    <LuChevronLeft size={16}/> Prev
                                </Button>
                                <div className={styles.scanPills}>
                                    {items.map((item, index) => (
                                        <Button key={index} size="sm" aria-pressed={index === currentIndex}
                                            variant={Object.keys(item.errors).length ? 'danger' : index === currentIndex ? 'primary' : 'secondary'}
                                            className={item.skipped ? styles.scanPillSkipped : undefined}
                                            onClick={() => setCurrentIndex(index)}
                                            title={`Entry ${index + 1}: ${item.skipped ? 'Skipped' : 'To be saved'}`}>
                                            {index + 1}
                                        </Button>
                                    ))}
                                </div>
                                <Button size="sm" onClick={() => setCurrentIndex(i => i + 1)}
                                    disabled={currentIndex === items.length - 1} title="Next item">
                                    Next <LuChevronRight size={16}/>
                                </Button>
                            </div>

                            <div className={styles.scanNavRight}>
                                {current.skipped ? (
                                    <span className={styles.scanStatusBadgeSkip}>
                                        <LuBan size={12} /> Skipped
                                    </span>
                                ) : (
                                    <span className={styles.scanStatusBadgeSave}>
                                        <LuCheck size={12} /> To be saved
                                    </span>
                                )}

                                <Button size="sm" onClick={toggleCurrentSkip}
                                    variant={current.skipped ? 'success' : 'secondary'}>
                                    {current.skipped ? 'Include in save' : 'Skip entry'}
                                </Button>
                            </div>
                        </div>
                        <div className={current.skipped ? styles.scanFormDisabled : ''}>
                            <TextField id="scan-category" label="Category" list="scan-category-list"
                                value={current.entry.category ?? ''} error={current.errors.category}
                                onChange={event => updateCurrentField('category', event.target.value || null)} />
                            <datalist id="scan-category-list">
                                {categories.map(category => <option key={category} value={category}/>)}
                            </datalist>
                            <DynamicForm
                                entityName="BudgetEntry"
                                mode="save"
                                values={current.entry as Record<string, unknown>}
                                onChange={(field, value) => updateCurrentField(field, value)}
                                errors={current.errors}
                                dynamicOptions={{category: categories}}
                                skip={['category']}
                            />
                        </div>
                    </div>
                )}
            </DynamicFormDialog>
        </div>
    )
}
