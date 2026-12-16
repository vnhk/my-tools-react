import type {AudioAlbum, AudioTrack} from '../types'
import {getCoverUrl} from '../api'
import {fetchAuthenticatedImage} from '../../../common/hooks/useAuthenticatedImage'
import {reportClientError} from '../../../diagnostics/clientLogs'

let artworkRequestId = 0
let currentArtworkUrl: string | null = null

export function updateAudioMediaSession(track: AudioTrack, album: AudioAlbum | null) {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return
    try {
        const requestId = ++artworkRequestId
        const metadata = {
            title: track.title,
            artist: track.artist || album?.artist || '',
            album: album?.title || track.album || '',
        }
        navigator.mediaSession.metadata = new MediaMetadata({...metadata, artwork: []})

        if (currentArtworkUrl) URL.revokeObjectURL(currentArtworkUrl)
        currentArtworkUrl = null
        if (!album?.hasCover) return

        void fetchAuthenticatedImage(getCoverUrl(album.id))
            .then((objectUrl) => {
              if (!objectUrl) return
              if (requestId !== artworkRequestId) {
                URL.revokeObjectURL(objectUrl)
                return
              }
              currentArtworkUrl = objectUrl
              navigator.mediaSession.metadata = new MediaMetadata({
                ...metadata,
                artwork: [{src: objectUrl, sizes: '512x512', type: 'image/jpeg'}],
              })
            })
            .catch((error: unknown) => reportClientError('audio.mediaSession', error, 'WARN'))
    } catch (error) {
        reportClientError('audio.mediaSession', error, 'WARN')
    }
}

export function registerAudioMediaActions(actions: Partial<Record<MediaSessionAction, MediaSessionActionHandler>>) {
    if (!navigator.mediaSession?.setActionHandler) return () => {}
    const registered: MediaSessionAction[] = []
    for (const [action, handler] of Object.entries(actions)) {
        try {
            navigator.mediaSession.setActionHandler(action as MediaSessionAction, handler!)
            registered.push(action as MediaSessionAction)
        } catch {
            // Some TV browsers expose MediaSession but support only a subset of actions.
        }
    }
    return () => {
        for (const action of registered) {
            try { navigator.mediaSession.setActionHandler(action, null) } catch { /* Optional browser feature. */ }
        }
    }
}
