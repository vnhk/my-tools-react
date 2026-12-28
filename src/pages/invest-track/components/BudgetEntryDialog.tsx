import {useState} from 'react'
import {apiError} from '../../../api/errors'
import {getEntityConfig, validateFields} from '../../../api/entityConfig'
import type {BudgetEntry} from '../../../api/investments'
import {TextField} from '../../../components/fields/TextField'
import {DynamicForm} from '../../../components/ui/DynamicForm'
import {DynamicFormDialog} from '../../../components/ui/DynamicFormDialog'
import {useNotification} from '../../../components/ui/Notification'
import {saveBudgetEntry} from '../budgetDraft'
import {BudgetEntryAttachments} from './BudgetEntryAttachments'

interface Props {
    initial: Partial<BudgetEntry>
    categories?: string[]
    quick?: boolean
    onSaved?: () => void
    onClose: () => void
}

export function BudgetEntryDialog({initial, categories = [], quick, onSaved, onClose}: Props) {
    const [entry, setEntry] = useState(initial)
    const [errors, setErrors] = useState<Record<string, string>>({})
    const [files, setFiles] = useState<File[]>([])
    const {showSuccess, showError} = useNotification()
    const mode = entry.id ? 'edit' : 'save'

    function change(field: string, value: unknown) {
        setEntry(current => ({...current, [field]: value}))
        setErrors(previous => ({...previous, [field]: ''}))
    }

    async function save() {
        if (!getEntityConfig('BudgetEntry')) return showError('Budget fields are unavailable. Try again.')
        const invalid = validateFields('BudgetEntry', entry, mode)
        if (!entry.category?.trim()) invalid.category = 'Category is required'
        if (Object.keys(invalid).length) return setErrors(invalid)
        try {
            await saveBudgetEntry(entry, files)
            showSuccess('Saved')
            onClose()
            onSaved?.()
        } catch (error) {
            showError(apiError(error, 'Failed to save'))
        }
    }

    return <DynamicFormDialog open title={quick ? 'Quick Add Entry' : entry.id ? 'Edit Entry' : 'New Entry'}
        onClose={onClose} onConfirm={save}>
        {!quick && <>
            <TextField label="Category" id="entry-category" list="entry-category-list"
                value={entry.category ?? ''} error={errors.category}
                onChange={event => change('category', event.target.value || null)} />
            <datalist id="entry-category-list">
                {categories.map(category => <option key={category} value={category}/>)}
            </datalist>
        </>}
        <DynamicForm entityName="BudgetEntry" mode={mode} values={entry} onChange={change} errors={errors}
            skip={quick ? ['category', 'entryType', 'isRecurring', 'tags'] : ['category']} />
        <BudgetEntryAttachments entryId={entry.id} pendingFiles={files} onPendingFilesChange={setFiles}/>
    </DynamicFormDialog>
}
