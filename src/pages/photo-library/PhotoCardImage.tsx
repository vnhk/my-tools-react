import layout from '../../styles/layout.module.css'
import { useState, useEffect, useRef } from 'react'
import type { PhotoItem } from './types'
import { getPhotoFileUrl } from './api'
import { thumbnailQueue } from './thumbnailQueue'
import {
  isHeicFormat,
  isSafariOrApple,
  convertHeicToJpegUrl,
  captureVideoThumbnail,
} from '../../utils/mediaUtils'
import { FaFileVideo, FaImage } from 'react-icons/fa'

interface Props {
  photo: PhotoItem
  className?: string
}

export function PhotoCardImage({ photo, className }: Props) {
  const [isVisible, setIsVisible] = useState(false)
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const fallbackRef = useRef<(() => Promise<void>) | null>(null)

  const isHeic = isHeicFormat(photo.filename)
  const isVideo = photo.mediaType === 'VIDEO'
  const isSafari = isSafariOrApple()

  // Only request thumbnails when cards enter the viewport; the queue batches up to ten IDs.
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    let cancelQueue: (() => void) | null = null

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setIsVisible(true)
          observer.disconnect()
          cancelQueue = thumbnailQueue.enqueue(photo.id, (thumbnailSrc) => {
            if (thumbnailSrc) {
              setSrc(thumbnailSrc)
            } else {
              void fallbackRef.current?.()
            }
          })
        }
      },
      { rootMargin: '200px' }
    )

    observer.observe(el)
    return () => {
      observer.disconnect()
      if (cancelQueue) cancelQueue()
    }
  }, [photo.id])

  const handleFallback = async () => {
    if (loading) return
    setLoading(true)

    try {
      const fileUrl = getPhotoFileUrl(photo.id)
      if (isVideo) {
        // Extract 1st frame from video on client
        const thumbUrl = await captureVideoThumbnail(fileUrl)
        setSrc(thumbUrl)
        setFailed(false)
        thumbnailQueue.cacheResult(photo.id, thumbUrl)
      } else if (isHeic) {
        if (isSafari) {
          // Safari has native HEIC decoding built-in
          setSrc(fileUrl)
          setFailed(false)
          return
        }
        // Non-Safari browsers: try WASM conversion
        const token = localStorage.getItem('token')
        const res = await fetch(fileUrl, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (!res.ok) throw new Error('Failed to fetch photo file')
        const blob = await res.blob()
        const converted = await convertHeicToJpegUrl(blob, photo.id)
        if (converted) {
          setSrc(converted)
          setFailed(false)
          thumbnailQueue.cacheResult(photo.id, converted)
        } else {
          setFailed(true)
        }
      } else if (src !== fileUrl && !/\.(dng|raw|cr2|nef)$/i.test(photo.filename)) {
        setSrc(fileUrl)
      } else {
        setFailed(true)
      }
    } catch (e) {
      console.warn('Fallback thumbnail failed for:', photo.filename, e)
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }
  fallbackRef.current = handleFallback

  return (
    <div
      ref={containerRef}
      className={className}
      title={failed ? 'Thumbnail unavailable. Open the file to preview or download it.' : undefined}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: 'rgba(255, 255, 255, 0.03)',
      }}
    >
      {!isVisible || failed || !src ? (
        <div className={layout.center} style={{
          width: '100%', height: '100%',
          background: failed ? 'var(--control-surface)' : undefined,
          color: failed ? 'var(--color-text-tertiary)' : undefined,
        }}>
          {isVideo
            ? <FaFileVideo size={failed ? 36 : 28} color="var(--color-danger)" opacity={failed ? 1 : 0.35} />
            : <FaImage size={failed ? 36 : 28} opacity={failed ? 1 : 0.2} />}
        </div>
      ) : (
        <img
          src={src}
          alt={photo.filename}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
          loading="lazy"
          onError={() => src.startsWith('blob:') ? handleFallback() : setFailed(true)}
        />
      )}
    </div>
  )
}
