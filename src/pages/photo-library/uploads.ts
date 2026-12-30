import { apiError } from '../../api/errors'
import { uploadPhoto } from './api'
import type { PhotoAlbum } from './types'

export type UploadResult = { name: string; error?: string }
export interface LibraryUploads {
  busy: boolean
  accept: string
  upload: (files: File[], album?: PhotoAlbum) => Promise<void>
}

export async function uploadBatch(
  files: File[],
  album: PhotoAlbum | undefined,
  progress: (message: string) => void,
  send: (file: File, folder?: string, tags?: string[]) => Promise<{ data: { id?: string } | null }> = uploadPhoto,
) {
  const tags = album ? album.tags?.length ? album.tags : [album.name] : undefined
  const results: UploadResult[] = []
  for (const [index, file] of files.entries()) {
    progress(`Uploading ${index + 1} of ${files.length} · ${file.name}`)
    try {
      const { data } = await send(file, album?.name, tags)
      results.push(data?.id ? { name: file.name } : {
        name: file.name, error: 'Indexing was not confirmed. Check the library before retrying.',
      })
    } catch (error) {
      results.push({ name: file.name, error: apiError(error, 'Upload failed. Check your connection and storage.') })
    }
  }
  return results
}
