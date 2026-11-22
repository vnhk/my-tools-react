import Hls from 'hls.js'
import {reportClientError} from '../../../diagnostics/clientLogs'

export const hlsBufferConfig = {
    maxBufferLength: 120,
    maxMaxBufferLength: 180,
    backBufferLength: 30,
    maxBufferSize: 60 * 1000 * 1000,
}

export function bufferedAhead(media: HTMLMediaElement): number {
    for (let i = 0; i < media.buffered.length; i++) {
        if (media.currentTime >= media.buffered.start(i) && media.currentTime <= media.buffered.end(i)) {
            return media.buffered.end(i) - media.currentTime
        }
    }
    return 0
}

/** hls.js fills the rolling target continuously; the watchdog never restarts an active download. */
export function monitorHlsBuffer(hls: Hls, media: HTMLVideoElement) {
    let lastWarning = 0
    const check = () => {
        if (media.ended || media.seeking || media.paused || !hls.loadingEnabled) return
        const ahead = bufferedAhead(media)
        const remaining = Number.isFinite(media.duration) ? media.duration - media.currentTime : Infinity
        if (ahead < Math.min(60, remaining)) {
            if (!hls.bufferingEnabled) hls.resumeBuffering()
            if (ahead < 5 && Date.now() - lastWarning > 60_000) {
                lastWarning = Date.now()
                reportClientError('video.buffer', {bufferedSeconds: Math.round(ahead), readyState: media.readyState,
                    targetSeconds: hls.config.maxBufferLength}, 'WARN')
            }
        }
    }
    const timer = setInterval(check, 10_000)
    media.addEventListener('waiting', check)
    hls.on(Hls.Events.DESTROYING, () => {
        clearInterval(timer)
        media.removeEventListener('waiting', check)
    })
}
