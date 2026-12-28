import client from './client'

export interface FieldConfig {
    field: string
    displayName: string
    internalName: string
    inSaveForm: boolean
    inEditForm: boolean
    inTable: boolean
    required: boolean
    min: number
    max: number
    wysiwyg: boolean
    sortable: boolean
    filterable: boolean
    fetchable: boolean
    strValues: string[] | null
    intValues: number[] | null
    dataType: string
    dynamicStrValues: boolean
    dynamicStrValuesList: string[] | null
}

type ChoiceField = Pick<FieldConfig, 'strValues' | 'intValues' | 'dynamicStrValues' | 'dynamicStrValuesList'>

// An empty dynamic list is still a choice field. An unselected integer is distinct from zero.
export function fieldChoices(field: ChoiceField, options?: string[]): string[] | undefined {
    if (field.strValues?.length) return field.strValues
    if (field.intValues?.length) return field.intValues.map(String)
    if (field.dynamicStrValues || field.dynamicStrValuesList?.length) return options ?? field.dynamicStrValuesList ?? []
}

export type EntityConfig = Record<string, FieldConfig>
export type AllEntityConfigs = Record<string, EntityConfig>

// Module-level cache — fetched once, reused everywhere
let cache: AllEntityConfigs | null = null
let pending: Promise<AllEntityConfigs> | null = null

export async function getEntityConfigs(): Promise<AllEntityConfigs> {
    if (cache) return cache
    if (pending) return pending
    pending = client.get<AllEntityConfigs>('/config').then((res) => {
        cache = res.data
        return cache
    }).finally(() => {
        pending = null
    })
    return pending
}

export function getEntityConfig(entityName: string): EntityConfig | undefined {
    return cache?.[entityName]
}

export function getTableColumns(entityName: string): FieldConfig[] {
    const config = cache?.[entityName]
    if (!config) return []
    return Object.values(config).filter((f) => f.inTable)
}

export function getSaveFormFields(entityName: string): FieldConfig[] {
    const config = cache?.[entityName]
    if (!config) return []
    return Object.values(config).filter((f) => f.inSaveForm)
}

export function getEditFormFields(entityName: string): FieldConfig[] {
    const config = cache?.[entityName]
    if (!config) return []
    return Object.values(config).filter((f) => f.inEditForm)
}

export function validateFields(
    entityName: string,
    values: Record<string, unknown>,
    mode?: 'save' | 'edit',
): Record<string, string> {
    const config = cache?.[entityName]
    if (!config) return {}
    const errors: Record<string, string> = {}
    for (const [fieldName, col] of Object.entries(config)) {
        if (mode === 'save' && !col.inSaveForm) continue
        if (mode === 'edit' && !col.inEditForm) continue
        const val = values[fieldName]
        const str = val != null ? String(val) : ''
        if (col.required && !str.trim()) {
            errors[fieldName] = `${col.displayName} is required`
            continue
        }
        if (str.trim() && col.strValues?.length && !col.strValues.includes(str)) {
            errors[fieldName] = `${col.displayName} must be one of: ${col.strValues.join(', ')}`
            continue
        }
        if (col.dataType.toLowerCase() === 'number') {
            if (str.trim() !== '' && str !== '0' && str !== '-0') {
                const num = Number(str)
                if (isNaN(num) || num < col.min || (col.max > 0 && num > col.max)) {
                    errors[fieldName] = `${col.displayName} must be a number between ${col.min} and ${col.max}`
                }
            }
        } else if (str.trim()) {
            if (str.length < col.min) errors[fieldName] = `${col.displayName} must be at least ${col.min} characters`
            else if (col.max > 0 && str.length > col.max) errors[fieldName] = `${col.displayName} must be at most ${col.max} characters`
        }
    }
    return errors
}
