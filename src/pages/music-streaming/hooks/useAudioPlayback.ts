import {useCallback, useState} from 'react'
import {reportClientError} from '../../../diagnostics/clientLogs'

export function useAudioPlayback() {
    const [playbackError, setPlaybackError] = useState<string | null>(null)
    const playAudio = useCallback(async (audio: HTMLAudioElement) => {
        setPlaybackError(null)
        try {
            // Older TV browsers can return void instead of a promise.
            await Promise.resolve(audio.play())
        } catch (error) {
            if (error instanceof Error && error.name === 'AbortError') throw error
            const blocked = error instanceof Error && error.name === 'NotAllowedError'
            setPlaybackError(blocked
                ? 'Press Play on this TV to allow audio playback. A phone remote cannot grant browser playback permission.'
                : 'Audio playback failed. Check the connection, certificate, and supported audio format.')
            reportClientError('audio.play', error)
            throw error
        }
    }, [])
    return {playAudio, playbackError, setPlaybackError}
}
