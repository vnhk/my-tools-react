import { useEffect, useState } from 'react'

export async function fetchAuthenticatedImage(src: string, signal?: AbortSignal): Promise<string | null> {
  const token = localStorage.getItem('token')
  const response = await fetch(src, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    signal,
  })

  if (response.status === 404) return null
  if (!response.ok) throw new Error(`Image request failed with status ${response.status}`)

  return URL.createObjectURL(await response.blob())
}

export function useAuthenticatedImage(src?: string | null): string | undefined {
  const [image, setImage] = useState<{ src: string; objectUrl: string } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    let loadedObjectUrl: string | null = null

    if (src) {
      fetchAuthenticatedImage(src, controller.signal)
        .then((loadedUrl) => {
          if (!loadedUrl) return
          if (active) {
            loadedObjectUrl = loadedUrl
            setImage({ src, objectUrl: loadedUrl })
          } else {
            URL.revokeObjectURL(loadedUrl)
          }
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            console.warn('Failed to fetch authenticated image', error)
          }
        })
    }

    return () => {
      active = false
      controller.abort()
      if (loadedObjectUrl) URL.revokeObjectURL(loadedObjectUrl)
    }
  }, [src])

  return image && image.src === src ? image.objectUrl : undefined
}
