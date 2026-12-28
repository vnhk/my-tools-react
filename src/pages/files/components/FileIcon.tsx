import { FaFile, FaFileAlt, FaFileArchive, FaFileAudio, FaFileImage, FaFilePdf, FaFileVideo, FaFolder } from 'react-icons/fa'
import { type FileItem, IMAGE_EXT, VIDEO_EXT, PDF_EXT, isTextFile } from '../fileTypes'

export function FileIcon({item, size = 16}: { item: FileItem; size?: number }) {
    const ext = (item.extension ?? '').toLowerCase()
    const style = {flexShrink: 0 as const}
    if (item.directory) return <FaFolder size={size} color="var(--color-warning, #f59e0b)" style={style}/>
    if (IMAGE_EXT.has(ext)) return <FaFileImage size={size} color="var(--color-primary, #a5b4fc)" style={style}/>
    if (VIDEO_EXT.has(ext)) return <FaFileVideo size={size} color="var(--color-danger, #ef4444)" style={style}/>
    if (PDF_EXT.has(ext)) return <FaFilePdf size={size} color="#f87171" style={style}/>
    if (isTextFile(item)) return <FaFileAlt size={size} color="var(--color-text-secondary)" style={style}/>
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return <FaFileArchive size={size} color="#fbbf24"
                                                                               style={style}/>
    if (['mp3', 'wav', 'flac', 'ogg'].includes(ext)) return <FaFileAudio size={size} color="#34d399" style={style}/>
    return <FaFile size={size} color="var(--color-text-tertiary)" style={style}/>
}
