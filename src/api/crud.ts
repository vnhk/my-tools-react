import client from './client'

export interface Page<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

// Normalizes a raw API response that may be a Page object or a plain array
export function toPage<T>(data: Page<T> | T[]): Page<T> {
  if (Array.isArray(data)) {
    return { content: data, totalElements: data.length, totalPages: 1, number: 0, size: data.length }
  }
  return { ...data, content: data.content ?? [] }
}

export interface SearchParams {
  page?: number
  size?: number
  sort?: string
  direction?: 'asc' | 'desc'
  search?: string
}

export function createCrudApi<T, Create = Partial<T>, Update = Partial<T>, Detail = T>(path: string) {
  return {
    getAll: (params?: SearchParams | Record<string, unknown>) => client.get<Page<T>>(path, {params}),
    getById: (id: string) => client.get<Detail>(path + '/' + id),
    create: (data: Create) => client.post<T>(path, data),
    update: (id: string, data: Update) => client.put<T>(path + '/' + id, data),
    deleteMany: (ids: string[]) => client.post(path + '/delete-many', ids),
    delete: (id: string) => client.delete(path + '/' + id),
  }
}
