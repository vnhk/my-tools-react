import type { FileItem } from '../files/fileTypes'

// The TV supports a narrower set of formats than the full file viewer.
export type RemoteFileItem = Omit<FileItem, 'modificationDate'>

const IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'])
const VIDEO_EXT = new Set(['mp4', 'webm', 'mov', 'mkv'])
const PDF_EXT = new Set(['pdf'])
const TEXT_EXT = new Set(['txt', 'md', 'json', 'xml', 'csv', 'log', 'yaml', 'yml'])

export type ViewerType = 'image' | 'video' | 'pdf' | 'text'

export function getViewerType(item: Pick<RemoteFileItem, 'directory' | 'extension'>): ViewerType | null {
  if (item.directory) return null
  const ext = (item.extension ?? '').toLowerCase()
  if (IMAGE_EXT.has(ext)) return 'image'
  if (VIDEO_EXT.has(ext)) return 'video'
  if (PDF_EXT.has(ext)) return 'pdf'
  if (TEXT_EXT.has(ext)) return 'text'
  return null
}
