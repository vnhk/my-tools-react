import {useState, useRef, useEffect, useCallback} from 'react'
import type {AudioLibrarySummary, AudioPlaylist} from '../types'
import {fetchAudioSummary, fetchPlaylists, getCoverUrl} from '../api'

export function useAudioLibrary() {
  // In-memory library state and cover image preloader
  const [librarySummary, setLibrarySummary] = useState<AudioLibrarySummary | null>(null)
  const [playlists, setPlaylists] = useState<AudioPlaylist[]>([])
  const [isLibraryLoading, setIsLibraryLoading] = useState(false)
  const [libraryLoaded, setLibraryLoaded] = useState(false)
  const preloadedCoversRef = useRef<Set<string>>(new Set())

  const loadLibrary = useCallback(async (force = false) => {
    if (libraryLoaded && !force) return
    setIsLibraryLoading(true)
    try {
      const [sumRes, plRes] = await Promise.all([
        fetchAudioSummary(),
        fetchPlaylists(),
      ])
      const summary = sumRes.data
      setLibrarySummary(summary)
      setPlaylists(plRes.data)
      setLibraryLoaded(true)

      // Preload all cover images into browser Image cache in memory
      if (summary && summary.albums) {
        summary.albums.forEach((alb) => {
          if (alb.hasCover && !preloadedCoversRef.current.has(alb.id)) {
            const img = new Image()
            img.src = getCoverUrl(alb.id)
            preloadedCoversRef.current.add(alb.id)
          }
        })
      }
    } catch (e) {
      console.warn('Failed to load audio library into memory', e)
    } finally {
      setIsLibraryLoading(false)
    }
  }, [libraryLoaded])

  useEffect(() => {
    loadLibrary()
  }, [loadLibrary])

  const getAlbumById = useCallback((albumId: string) => {
    if (!librarySummary || !librarySummary.albums) return undefined
    return librarySummary.albums.find((a) => a.id === albumId)
  }, [librarySummary])

  return {librarySummary, playlists, isLibraryLoading, libraryLoaded, loadLibrary, getAlbumById}
}
