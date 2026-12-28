import {fieldChoices, getEditFormFields, getSaveFormFields} from '../../api/entityConfig'
import {useEntityConfig} from '../../hooks/useEntityConfig'
import {TextField} from '../fields/TextField'
import {NumberField} from '../fields/NumberField'
import {Checkbox} from '../fields/Checkbox'
import {SelectField} from '../fields/SelectField'
import {RichTextEditor} from './RichTextEditor'

interface DynamicFormProps {
    className?: string
    entityName: string
    mode: 'save' | 'edit'
    values: Record<string, unknown> | null
    onChange: (field: string, value: unknown) => void
    errors?: Record<string, string>
    skip?: string[]
    dynamicOptions?: Record<string, string[]>
}

export function DynamicForm({
    className, entityName, mode, values, onChange, errors = {}, skip = [], dynamicOptions = {},
}: DynamicFormProps) {
    const {failed} = useEntityConfig(entityName)
    if (failed) return <p role="alert">Failed to load form fields. Please reopen the form to retry.</p>

    const fields = mode === 'save'
        ? getSaveFormFields(entityName)
        : getEditFormFields(entityName)

    const visible = fields.filter((f) => !skip.includes(f.field))

    return (
        <div className={className} style={className ? undefined : {display: 'flex', flexDirection: 'column', gap: 'var(--space-md)'}}>
            {visible.map((f, i) => {
                const val = values == null ? null : values[f.field]

                if (f.wysiwyg) {
                    return (
                        <div key={f.field}>
                            <RichTextEditor
                                value={String(val ?? '')}
                                onChange={(html) => onChange(f.field, html)}
                                height="70vh"
                                placeholder={f.displayName}
                            />
                            {errors[f.field] && <span
                                style={{color: 'var(--color-danger, red)', fontSize: '0.8em'}}>{errors[f.field]}</span>}
                        </div>
                    )
                }

                const props = {label: f.displayName, required: f.required, error: errors[f.field]}
                const change = (value: unknown) => onChange(f.field, value)
                const choices = fieldChoices(f, dynamicOptions[f.field])
                if (choices) {
                    return <SelectField key={f.field} {...props} placeholder="— Select —"
                        value={String(val ?? '')} options={choices.map(value => ({value, label: value}))}
                        onChange={event => change(event.target.value)} />
                }

                if (typeof val === 'boolean') {
                    return <Checkbox key={f.field} label={f.displayName} checked={val}
                        onChange={event => change(event.target.checked)} />
                }

                const dataType = f.dataType?.toUpperCase()
                const boundedNumber = f.min != null && f.max != null && typeof val === 'number'
                if (dataType === 'NUMBER' || (boundedNumber && dataType !== 'DATE' && dataType !== 'DATETIME')) {
                    return <NumberField key={f.field} {...props} autoFocus={i === 0}
                        value={val as number | '' | null} min={f.min ?? undefined} max={f.max > 0 ? f.max : undefined}
                        onChange={value => change(value === '' ? null : value)} />
                }

                const type = dataType === 'DATETIME' ? 'datetime-local' : dataType === 'DATE' ? 'date' : 'text'
                const value = String(val ?? '')
                return <TextField key={f.field} {...props} autoFocus={i === 0} type={type}
                    value={type === 'text' ? value : value.slice(0, type === 'date' ? 10 : 16)}
                    onChange={event => change(event.target.value)} />
            })}
        </div>
    )
}
