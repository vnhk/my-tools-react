import { useEffect, useState } from 'react'
import { thumbnailQueue } from './thumbnailQueue'

interface Props {
  id: string
  alt: string
  className?: string
  loading?: 'eager' | 'lazy'
}

export function PhotoThumbnailImage({ id, alt, className, loading = 'lazy' }: Props) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => thumbnailQueue.enqueue(id, setSrc), [id])

  if (!src) return null
  return <img src={src} alt={alt} className={className} loading={loading} />
}
