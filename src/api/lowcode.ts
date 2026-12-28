import client from './client'
import { createCrudApi } from './crud'

export interface LowCodeClassDetails {
  id: string
  field: string
  displayName: string
  type: string
  defaultValue: string | null
  inSaveForm: boolean
  inEditForm: boolean
  inTable: boolean
  required: boolean
  min: number | null
  max: number | null
}

export interface LowCodeClass {
  id: string
  moduleName: string
  packageName: string
  routeName: string
  status: string
  historyEnabled: boolean
  className: string
  lowCodeClassDetails: LowCodeClassDetails[]
}

export const lowcodeApi = {
  ...createCrudApi<LowCodeClass>('/lowcode-generator'),
  runGenerator: (id: string) =>
    client.post<void>(`/lowcode-generator/${id}/generate`),
}
