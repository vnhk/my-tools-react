import type {AudioAlbum, AudioTrack} from '../types'
import {getCoverUrl} from '../api'
import {reportClientError} from '../../../diagnostics/clientLogs'

export function updateAudioMediaSession(track: AudioTrack, album: AudioAlbum | null) {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return
    try {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: track.title,
            artist: track.artist || album?.artist || '',
            album: album?.title || track.album || '',
            artwork: album?.hasCover ? [{src: getCoverUrl(album.id), sizes: '512x512', type: 'image/jpeg'}] : [],
        })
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
