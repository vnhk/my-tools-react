import {useState, useEffect, useCallback} from 'react'
import type {AudioLibrarySummary, AudioPlaylist} from '../types'
import {fetchAudioSummary, fetchPlaylists} from '../api'

export function useAudioLibrary() {
  const [librarySummary, setLibrarySummary] = useState<AudioLibrarySummary | null>(null)
  const [playlists, setPlaylists] = useState<AudioPlaylist[]>([])
  const [isLibraryLoading, setIsLibraryLoading] = useState(false)
  const [libraryLoaded, setLibraryLoaded] = useState(false)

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
