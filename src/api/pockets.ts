import client from './client'
import { createCrudApi, type Page, type SearchParams } from './crud'

export interface Pocket {
  id: string
  name: string
  creationDate: string | null
  modificationDate: string | null
  deleted: boolean
  pocketSize: number
}

export interface PocketItem {
  id: string
  summary: string
  content: string
  orderInPocket: number | null
  encrypted: boolean
  deleted: boolean
  creationDate: string | null
  modificationDate: string | null
  pocketName?: string
}

export const pocketsApi = createCrudApi<Pocket>('/pocket-app/pockets')

export const pocketItemsApi = {
  ...createCrudApi<PocketItem, Partial<PocketItem> & {pocketName: string}>('/pocket-app/all-pocket-items'),
  getByPocket: (pocketName: string, params?: SearchParams) =>
    client.get<Page<PocketItem>>('/pocket-app/all-pocket-items', {
      params: { 'pocket-name': pocketName, ...params },
    }),

  decrypt: (id: string, password: string) =>
    client.post<{ content: string }>(`/pocket-app/all-pocket-items/${id}/decrypt`, { password }),

  bulkMove: (itemIds: string[], targetPocketId: string) =>
    client.post<void>('/pocket-app/all-pocket-items/bulk-move', { itemIds, targetPocketId }),
}
