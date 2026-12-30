import client from '../../api/client'
import type { PhotoItem, PhotoAlbum } from './types'

export type TagMatch = 'ALL' | 'ANY'

export interface PhotoQueryParams {
  albumId?: string
  tag?: string[]
  tagMatch?: TagMatch
  mediaType?: 'PHOTO' | 'VIDEO'
  favorite?: boolean
  query?: string
}

export interface PhotoThumbnailBatchItem {
  id: string
  status: 'READY' | 'PENDING' | 'REJECTED' | 'NOT_FOUND'
  thumbnailBytes: string | null
  retryAfterSeconds: number | null
}

export async function photoFormats() {
  const { data } = await client.get<string[]>('/photos/formats')
  return data.map(ext => '.' + ext).join(',')
}

export function getPhotoFileUrl(id: string, preview = false): string {
  const token = localStorage.getItem('token')
  const base = `/api/photos/${encodeURIComponent(id)}/file`
  const params = new URLSearchParams()
  if (preview) params.set('preview', 'true')
  if (token) params.set('token', token)
  return params.size ? base + '?' + params : base
}

export function getPhotoDownloadUrl(id: string): string {
  const token = localStorage.getItem('token')
  const base = `/api/photos/${encodeURIComponent(id)}/file?download=true`
  return token ? `${base}&token=${encodeURIComponent(token)}` : base
}

export function getAlbumZipDownloadUrl(albumId: string): string {
  const token = localStorage.getItem('token')
  const base = `/api/photos/albums/${encodeURIComponent(albumId)}/download-zip`
  return token ? `${base}?token=${encodeURIComponent(token)}` : base
}

export async function downloadPhotosZip(ids: string[]) {
  const response = await client.post('/photos/download-zip', ids, {
    responseType: 'blob',
  })
  const url = window.URL.createObjectURL(new Blob([response.data]))
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', `photos_${Date.now()}.zip`)
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

export async function fetchPhotoThumbnailBatch(ids: string[]): Promise<PhotoThumbnailBatchItem[]> {
  const response = await client.get<PhotoThumbnailBatchItem[]>('/photos/thumbnails/batch', {
    params: { ids },
  })
  return response.data
}

export async function fetchPhotos(params?: PhotoQueryParams) {
  return client.get<PhotoItem[]>('/photos', { params })
}

export async function fetchPhotoYears(params?: PhotoQueryParams) {
  return client.get<number[]>('/photos/years', { params })
}

export async function fetchPhoto(id: string) {
  return client.get<PhotoItem>(`/photos/${encodeURIComponent(id)}`)
}

export async function uploadPhoto(file: File, folder?: string, tags?: string[]) {
  const formData = new FormData()
  formData.append('file', file)
  if (folder) formData.append('folder', folder)
  if (tags && tags.length > 0) {
    tags.forEach((t) => formData.append('tags', t))
  }
  return client.post<PhotoItem>('/photos/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export async function updatePhotoTags(id: string, tags: string[]) {
  return client.post<PhotoItem>(`/photos/${encodeURIComponent(id)}/tags`, tags)
}

export async function batchUpdateTags(ids: string[], addTags: string[], removeTags: string[]) {
  return client.post<void>('/photos/batch-tags', {
    ids,
    addTags,
    removeTags,
  })
}

export async function toggleFavorite(id: string) {
  return client.post<PhotoItem>(`/photos/${encodeURIComponent(id)}/favorite`)
}

export async function deletePhoto(id: string) {
  return client.delete<void>(`/photos/${encodeURIComponent(id)}`)
}

export async function fetchAlbums() {
  return client.get<PhotoAlbum[]>('/photos/albums')
}

export async function fetchAlbum(id: string) {
  return client.get<PhotoAlbum>(`/photos/albums/${encodeURIComponent(id)}`)
}

export async function saveAlbum(album: Partial<PhotoAlbum>) {
  return client.post<PhotoAlbum>('/photos/albums', album)
}

export async function deleteAlbum(id: string) {
  return client.delete<void>(`/photos/albums/${encodeURIComponent(id)}`)
}

export async function fetchTags() {
  return client.get<Record<string, number>>('/photos/tags')
}

export async function reloadLibrary() {
  return client.post<void>('/photos/reload')
}
