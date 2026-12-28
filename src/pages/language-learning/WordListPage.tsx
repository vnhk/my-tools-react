import { validateFields } from '../../api/entityConfig'
import {useState} from 'react'
import {useLocation} from 'react-router-dom'
import {DataTable} from '../../components/table/DataTable'
import {DynamicFormDialog} from '../../components/ui/DynamicFormDialog'
import {DynamicForm} from '../../components/ui/DynamicForm'
import {EntityFilters} from '../../components/ui/EntityFilters'
import {ImportExportBar} from '../../components/ui/ImportExportBar'
import {Toolbar} from '../../components/ui/Toolbar'
import {buildColumnsFromConfig} from '../../components/table/configColumns'
import {useTableState} from '../../hooks/useTableState'
import {useTableActions} from '../../hooks/useTableActions'
import {useEntityFilters} from '../../hooks/useEntityFilters'
import {useNotification} from '../../components/ui/Notification'
import {usePagedRows} from '../../hooks/usePagedRows'
import {languageLearningApi, TranslationRecord} from '../../api/languageLearning'
import styles from './WordListPage.module.css'

export function WordListPage() {
    const {showSuccess, showError} = useNotification()
    const {pathname} = useLocation()
    const language = pathname.startsWith('/english') ? 'EN' : 'ES'
    const table = useTableState({sortBy: 'sourceText', sortDir: 'asc'}, `lang-words-${language}`)
    const {filters, setFilter, clearFilters} = useEntityFilters()
    const {rows, total, loading, failed, reload: load} = usePagedRows(languageLearningApi.list, {
        page: table.page, size: table.pageSize, sort: table.sortBy, direction: table.sortDir, ...filters, language,
    })
    const [dialogOpen, setDialogOpen] = useState(false)
    const [editItem, setEditItem] = useState<Partial<TranslationRecord>>({language, markedForLearning: true})
    const [formErrors, setFormErrors] = useState<Record<string, string>>({})

    const columns = buildColumnsFromConfig<TranslationRecord>('TranslationRecord')

    function edit(item: Partial<TranslationRecord>) {
        setEditItem({...item})
        setFormErrors({})
        setDialogOpen(true)
    }

    const actions = useTableActions<TranslationRecord>({
        onDelete: async (selected) => {
            for (const r of selected) await languageLearningApi.delete(r.id)
        },
        onEdit: edit,
        onRefresh: load,
    })

    const handleSave = async () => {
        const errors = validateFields('TranslationRecord', editItem as Record<string, unknown>)
        if (Object.keys(errors).length > 0) {
            setFormErrors(errors)
            return
        }
        try {
            const payload = {...editItem, language}
            if (editItem.id) {
                await languageLearningApi.update(editItem.id, payload)
            } else {
                await languageLearningApi.create(payload)
            }
            showSuccess('Saved')
            setDialogOpen(false)
            load()
        } catch {
            showError('Failed to save record')
        }
    }

    const displayedRows = table.search
        ? rows.filter((r) =>
            r.sourceText?.toLowerCase().includes(table.search.toLowerCase()) ||
            r.textTranslation?.toLowerCase().includes(table.search.toLowerCase())
        )
        : rows

    return (
        <div className={styles.page}>
            <Toolbar>
                <ImportExportBar
                    exportUrl="/language-learning/words/export"
                    importUrl="/language-learning/words/import"
                    entityLabel="Words"
                    onImportSuccess={load}
                    filters={filters}
                />
                <EntityFilters
                    entityName="TranslationRecord"
                    filters={filters}
                    onFiltersChange={setFilter}
                    onClear={clearFilters}
                />
            </Toolbar>
            {failed && <p role="alert">Failed to load words</p>}
            <DataTable
                tableId={`lang-words-${language}`}
                columns={columns}
                rows={displayedRows}
                rowKey={(r) => r.id}
                loading={loading}
                {...table.tableProps}
                totalElements={total}
                actions={actions}
                onRowClick={edit}
                onAdd={() => edit({language, markedForLearning: true})}
                addLabel="Add Word"
            />

            <DynamicFormDialog
                open={dialogOpen}
                title={editItem.id ? 'Edit Word' : 'Add Word'}
                onClose={() => setDialogOpen(false)}
                onConfirm={handleSave}
            >
                <DynamicForm
                    entityName="TranslationRecord"
                    mode={editItem.id ? 'edit' : 'save'}
                    values={editItem as Record<string, unknown>}
                    onChange={(field, value) => setEditItem((s) => ({...s, [field]: value}))}
                    errors={formErrors}
                />
            </DynamicFormDialog>
        </div>
    )
}
