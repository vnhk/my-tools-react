import { useState } from 'react'
import { convertHeicToJpegUrl, isHeicFormat, isSafariOrApple } from '../../utils/mediaUtils'
import { getPhotoFileUrl } from './api'
import type { PhotoItem } from './types'
import styles from './PhotoLightboxModal.module.css'

// Mount per item so a slow conversion cannot replace a different photo.
export function PhotoPreviewImage({ photo }: { photo: PhotoItem }) {
  const video = photo.mediaType === 'VIDEO'
  const heic = isHeicFormat(photo.filename)
  const original = getPhotoFileUrl(photo.id)
  const preview = getPhotoFileUrl(photo.id, true)
  const usePreview = video || (heic && !isSafariOrApple()) || /\.(tiff?|dng|raw|cr2|nef)$/i.test(photo.filename)
  const [src, setSrc] = useState(usePreview ? preview : original)
  const [converting, setConverting] = useState(false)

  const fallback = async () => {
    if (src === original) return setSrc(preview)
    if (!heic || src !== preview) return setSrc('')
    setConverting(true)
    try {
      const response = await fetch(original)
      setSrc(response.ok ? await convertHeicToJpegUrl(await response.blob(), photo.id) ?? '' : '')
    } catch {
      setSrc('')
    } finally {
      setConverting(false)
    }
  }

  if (converting) return <p role="status">Preparing preview…</p>
  if (!src) return <p role="status">Preview unavailable. Use Download to open the original file.</p>
  return (
    <>
      <img className={styles.image} src={src} alt={photo.filename} onError={fallback} />
      {video && <span className={styles.previewNotice}>Still preview · Download the original for playback</span>}
    </>
  )
}
