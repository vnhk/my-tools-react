import { validateFields } from '../../api/entityConfig'
import { ImageScanButton } from '../../components/fields/FilePickerButton'
import {useState} from 'react'
import {DataTable} from '../../components/table/DataTable'
import {DynamicFormDialog} from '../../components/ui/DynamicFormDialog.tsx'
import {ImportExportBar} from '../../components/ui/ImportExportBar'
import {EntityFilters} from '../../components/ui/EntityFilters'
import {Toolbar} from '../../components/ui/Toolbar'
import {useTableState} from '../../hooks/useTableState'
import {useTableActions} from '../../hooks/useTableActions'
import {useEntityFilters} from '../../hooks/useEntityFilters'
import {useNotification} from '../../components/ui/Notification'
import {type IngredientDto, ingredientsApi} from '../../api/cookBook'
import { usePagedRows } from '../../hooks/usePagedRows'
import styles from './IngredientsPage.module.css'
import {DynamicForm} from '../../components/ui/DynamicForm'
import {buildColumnsFromConfig} from "../../components/table/configColumns.tsx";

export function IngredientsPage() {
    const {showSuccess, showError} = useNotification()

    const table = useTableState(
        {sortBy: 'name', sortDir: 'asc'},
        'ingredients',
    )

    const {filters, setFilter, clearFilters} = useEntityFilters()

    const { rows, total, loading, failed, reload: load } = usePagedRows(ingredientsApi.list, {
      page: table.page, size: table.pageSize, sort: table.sortBy, direction: table.sortDir, ...filters,
    })

    const [draft, setDraft] = useState<Partial<IngredientDto> | null>(null)
    const [preview, setPreview] = useState<string>()
    const [errors, setErrors] = useState<Record<string, string>>({})
    const editing = !!draft?.id && !preview

    function open(item: Partial<IngredientDto>, image?: string) {
        setDraft(item)
        setPreview(image)
        setErrors({})
    }

    function close() {
        setDraft(null)
        setPreview(undefined)
    }

    const COLUMNS = buildColumnsFromConfig<IngredientDto>(
        'Ingredient',
        {
            category: {
                render: (row) =>
                    row.category
                        ? <span className={styles.catBadge}>{row.category}</span>
                        : '—',
            }
        },
    )

    const actions = useTableActions<IngredientDto>({
        onDelete: async (selected) => {
            for (const r of selected) {
                await ingredientsApi.delete(r.id)
            }
        },

        onEdit: item => open(item),
        onRefresh: load,
    })

    async function save() {
        if (!draft) return
        const invalid = validateFields('Ingredient', draft, editing ? 'edit' : 'save')
        if (Object.keys(invalid).length) return setErrors(invalid)
        try {
            if (editing && draft.id) await ingredientsApi.update(draft.id, draft)
            else await ingredientsApi.create(draft)
            showSuccess(preview ? 'Ingredient saved' : 'Saved')
            close()
            load()
        } catch { showError('Failed to save ingredient') }
    }

    async function scan(image: string) {
        try {
            const ingredient = await ingredientsApi.scanNutritionTable(image)
            if (!ingredient) return showError('No nutrition data found. Try a clearer photo.')
            open(ingredient, image)
            showSuccess('Nutrition table scanned')
        } catch { showError('Failed to scan nutrition table') }
    }

    return (
        <div className={styles.page}>
            <Toolbar>
                <ImageScanButton onScan={scan}>Scan Nutrition Table</ImageScanButton>
                <ImportExportBar
                    exportUrl="/cook-book/ingredients/export"
                    importUrl="/cook-book/ingredients/import"
                    entityLabel="Ingredients"
                    onImportSuccess={load}
                    filters={filters}
                />
                <EntityFilters
                    entityName="Ingredient"
                    filters={filters}
                    onFiltersChange={setFilter}
                    onClear={clearFilters}
                />
            </Toolbar>

            {failed && <p role="alert">Failed to load ingredients</p>}
            <DataTable
                tableId="cook-book-ingredients"
                columns={COLUMNS}
                rows={rows}
                rowKey={(r) => r.id}
                loading={loading}
                {...table.pagingProps}
                totalElements={total}
                actions={actions}
                onRowClick={item => open(item)}
                onAdd={() => open({})}
                addLabel="New Ingredient"
            />
            <DynamicFormDialog open={!!draft} onClose={close} onConfirm={save}
                title={preview ? 'Scanned Ingredient' : editing ? 'Edit Ingredient' : 'New Ingredient'}>
                {preview && <img src={preview} alt="Nutrition table"
                    style={{width: '100%', maxHeight: 240, objectFit: 'contain', borderRadius: 8}} />}
                <DynamicForm entityName="Ingredient" mode={editing ? 'edit' : 'save'}
                    values={draft} errors={errors}
                    onChange={(field, value) => setDraft(prev => prev && {...prev, [field]: value})} />
            </DynamicFormDialog>
        </div>
    )
}
