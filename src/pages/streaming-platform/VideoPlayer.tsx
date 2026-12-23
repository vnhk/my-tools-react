import {hlsBufferConfig, monitorHlsBuffer} from './hooks/hlsBuffering'
import {reportClientError} from '../../diagnostics/clientLogs'
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import Hls from 'hls.js'
import { FaUndo } from 'react-icons/fa'
import { HlsPlaylistLoader } from './HlsPlaylistLoader'
import { Button } from '../../components/ui/Button'
import styles from './VideoPlayer.module.css'

function playlistResponseFormat(body: unknown) {
  if (typeof body !== 'string') return undefined
  const start = body.slice(0, 128).trimStart()
  if (start.startsWith('#EXTM3U')) return 'HLS'
  if (start.startsWith('WEBVTT')) return 'WebVTT'
  if (/^<(?:!doctype html|html)/i.test(start)) return 'HTML'
  return body.length ? 'unknown' : 'empty'
}

export interface SubtitleTrack {
  lang: string
  label: string
  url: string
}

export interface AudioTrackInfo {
  index: number
  name: string
  lang?: string
}

export interface VideoPlayerHandle {
  play(): void
  pause(): void
  seek(delta: number): void
  seekTo(time: number): void
  setVolume(delta: number): void
  toggleFullscreen(): void
  getVideoElement(): HTMLVideoElement | null
  setSubtitle(lang: string | null): void
  getActiveSubtitle(): string | null
  getSubtitleLangs(): string[]
  setAudioTrack(index: number): void
  getAudioTracks(): AudioTrackInfo[]
  getActiveAudioTrack(): number
}

interface Props {
  src: string
  format: 'HLS' | 'MP4'
  startTime?: number
  subtitles?: SubtitleTrack[]
  onProgress?: (time: number) => void
  onStartOver?: () => void
  onEnded?: () => void
  onNavigateNext?: () => void
  onNavigatePrev?: () => void
  hasNext?: boolean
  hasPrev?: boolean
}

function appendToken(url: string, token: string | null): string {
  if (!token) return url
  const separator = url.includes('?') ? '&' : '?'
  return `${url}${separator}token=${encodeURIComponent(token)}`
}

// Quick MediaSource.isTypeSupported() probe for the codecs HLS manifests commonly
// declare, so a "manifestIncompatibleCodecsError" can be cross-checked against what
// this specific browser/device actually supports (e.g. desktop Chromium vs RPi).
function probeCodecSupport() {
  if (typeof MediaSource === 'undefined') return 'MediaSource unavailable'
  const candidates = [
    ['video/mp4; codecs="avc1.42E01E"', 'H.264 Baseline'],
    ['video/mp4; codecs="avc1.4D401F"', 'H.264 Main'],
    ['video/mp4; codecs="avc1.640028"', 'H.264 High'],
    ['video/mp4; codecs="avc1.640033"', 'H.264 High L5.1'],
    ['video/mp4; codecs="hvc1.1.6.L93.B0"', 'HEVC/H.265 Main'],
    ['audio/mp4; codecs="mp4a.40.2"', 'AAC-LC'],
    ['audio/mp4; codecs="ac-3"', 'AC-3'],
    ['audio/mp4; codecs="ec-3"', 'E-AC-3'],
  ] as const
  return Object.fromEntries(
    candidates.map(([mime, label]) => [label, MediaSource.isTypeSupported(mime)])
  )
}

function fmt(secs: number) {
  if (!isFinite(secs) || secs < 0) return '0:00'
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = Math.floor(secs % 60)
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`
}

const VideoPlayer = forwardRef<VideoPlayerHandle, Props>(({
  src, format, startTime = 0, subtitles = [],
  onProgress, onStartOver, onEnded, onNavigateNext, onNavigatePrev, hasNext, hasPrev,
}, ref) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const progressBarRef = useRef<HTMLDivElement>(null)
  const hlsRef = useRef<Hls | null>(null)
  const hideTimerRef = useRef<ReturnType<typeof setTimeout>>()
  const restarted = useRef(false)
  const onProgressRef = useRef(onProgress)
  onProgressRef.current = onProgress

  const [playbackError, setPlaybackError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  const retryPosition = useRef<{ src: string; time: number } | null>(null)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [activeSub, setActiveSub] = useState<string | null>(null)
  const [showSubMenu, setShowSubMenu] = useState(false)
  const [resolvedSubtitles, setResolvedSubtitles] = useState<SubtitleTrack[]>([])
  const [audioTracks, setAudioTracks] = useState<AudioTrackInfo[]>([])
  const [activeAudioTrack, setActiveAudioTrack] = useState<number>(-1)
  const [showAudioMenu, setShowAudioMenu] = useState(false)
  // Native Fullscreen API requires a real user gesture (transient activation) —
  // a command arriving async over the remote-control WebSocket never has one,
  // so requestFullscreen() silently rejects for it. This CSS-only fallback needs
  // no browser permission at all, so it works from a remote command every time.
  const [cssFullscreen, setCssFullscreen] = useState(false)

  const handleToggleFullscreen = useCallback(() => {
    const c = containerRef.current
    if (!c) return
    if (cssFullscreen) {
      setCssFullscreen(false)
      return
    }
    if (!document.fullscreenElement) {
      // Some Chromium builds (e.g. on embedded/kiosk devices) either lack the
      // API, disable it via permissions policy, or throw synchronously instead
      // of rejecting a promise — guard all three so the CSS fallback always runs.
      if (!document.fullscreenEnabled || !c.requestFullscreen) {
        setCssFullscreen(true)
        return
      }
      try {
        c.requestFullscreen().catch(() => setCssFullscreen(true))
      } catch {
        setCssFullscreen(true)
      }
    } else {
      document.exitFullscreen().catch(() => {})
    }
  }, [cssFullscreen])

  useImperativeHandle(ref, () => ({
    play: () => { videoRef.current?.play()?.catch(() => {}) },
    pause: () => videoRef.current?.pause(),
    seek: (delta) => {
      const v = videoRef.current
      if (v) v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + delta))
    },
    seekTo: (time) => {
      const v = videoRef.current
      if (v) v.currentTime = Math.max(0, Math.min(v.duration || 0, time))
    },
    setVolume: (delta) => {
      const v = videoRef.current
      if (v) v.volume = Math.max(0, Math.min(1, v.volume + delta))
    },
    toggleFullscreen: handleToggleFullscreen,
    getVideoElement: () => videoRef.current,
    setSubtitle: (lang) => setActiveSub(lang),
    getActiveSubtitle: () => activeSub,
    getSubtitleLangs: () => resolvedSubtitles.map((s) => s.lang),
    setAudioTrack: (index) => {
      if (hlsRef.current) hlsRef.current.audioTrack = index
      setActiveAudioTrack(index)
    },
    getAudioTracks: () => {
      if (audioTracks.length) return audioTracks
      return (hlsRef.current?.audioTracks ?? []).map((t, index) => ({
        index: t.id ?? index,
        name: t.name || t.lang || `Track ${index + 1}`,
        lang: t.lang,
      }))
    },
    getActiveAudioTrack: () => (hlsRef.current ? hlsRef.current.audioTrack : activeAudioTrack),
  }))

  useEffect(() => {
    const video = videoRef.current
    if (!video || !src) return
    setPlaybackError(null)
    restarted.current = false
    const resumeTime = retryPosition.current?.src === src ? retryPosition.current.time : startTime
    retryPosition.current = null
    hlsRef.current?.destroy()
    hlsRef.current = null
    video.removeAttribute('src')
    setAudioTracks([])
    setActiveAudioTrack(-1)
    setShowAudioMenu(false)

    // Native <video> errors (unsupported codec/container, decode failure, etc.)
    // otherwise fail completely silently — nothing shows up in the console.
    const onNativeError = () => {
      const err = video.error
      if (!err || hlsRef.current) return
      reportClientError('video.native', {code: err.code, message: err.message, format})
      if (format === 'HLS') setPlaybackError('Playback could not start or continue.')
      console.error('[VideoPlayer] native <video> error', {
        code: err?.code,
        message: err?.message,
        format,
      })
    }
    const restorePosition = () => {
      if (!restarted.current && resumeTime > 5) video.currentTime = resumeTime
    }
    video.addEventListener('error', onNativeError)

    if (format === 'HLS') {
      const hlsSupported = Hls.isSupported()
      console.log('[VideoPlayer][HLS] starting', {
        src,
        hlsSupported,
        hlsVersion: Hls.version,
        codecSupport: probeCodecSupport(),
      })

      if (hlsSupported) {
        const hls = new Hls({
          ...hlsBufferConfig,
          pLoader: HlsPlaylistLoader,
          enableWorker: true,
          xhrSetup: (xhr) => {
            const currentToken = localStorage.getItem('token')
            if (currentToken) {
              xhr.setRequestHeader('Authorization', `Bearer ${currentToken}`)
            }
          }
        })
        hlsRef.current = hls
        monitorHlsBuffer(hls, video)

        hls.on(Hls.Events.MEDIA_ATTACHED, () => {
          console.log('[VideoPlayer][HLS] media attached')
        })
        hls.on(Hls.Events.MANIFEST_LOADING, () => {
          console.log('[VideoPlayer][HLS] loading master manifest', src)
        })
        hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
          console.log('[VideoPlayer][HLS] master manifest parsed', {
            levels: data.levels?.length,
            firstLevel: data.firstLevel,
            audioTracks: data.audioTracks?.length,
          })
          if (data.audioTracks && data.audioTracks.length > 0) {
            const tracks: AudioTrackInfo[] = data.audioTracks.map((t, index) => ({
              index: t.id ?? index,
              name: t.name || t.lang || `Track ${index + 1}`,
              lang: t.lang,
            }))
            setAudioTracks(tracks)
            setActiveAudioTrack(hls.audioTrack)
          }
          restorePosition()
        })
        hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, (_evt, data) => {
          console.log('[VideoPlayer][HLS] audio tracks updated', data.audioTracks?.length)
          const tracks: AudioTrackInfo[] = (data.audioTracks ?? []).map((t, index) => ({
            index: t.id ?? index,
            name: t.name || t.lang || `Track ${index + 1}`,
            lang: t.lang,
          }))
          setAudioTracks(tracks)
          setActiveAudioTrack(hls.audioTrack)
        })
        hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, (_evt, data) => {
          console.log('[VideoPlayer][HLS] audio track switched', data.id)
          setActiveAudioTrack(data.id)
        })
        hls.on(Hls.Events.LEVEL_LOADED, (_evt, data) => {
          console.log('[VideoPlayer][HLS] level loaded', {
            level: data.level,
            live: data.details?.live,
            fragments: data.details?.fragments?.length,
          })
        })
        let recoveryTimer: ReturnType<typeof setTimeout> | undefined
        let networkAttempts = 0
        let mediaAttempts = 0
        let stopped = false

        hls.on(Hls.Events.DESTROYING, () => {
          stopped = true
          clearTimeout(recoveryTimer)
        })

        hls.on(Hls.Events.ERROR, (_evt, data) => {
          if (stopped || hlsRef.current !== hls) return

          const status = data.response?.code
          const parsingError = data.details === Hls.ErrorDetails.LEVEL_PARSING_ERROR
            || data.details === Hls.ErrorDetails.MANIFEST_PARSING_ERROR
          if (!data.fatal && !parsingError && data.details !== Hls.ErrorDetails.LEVEL_EMPTY_ERROR) return

          const url = data.response?.url || data.url || data.context?.url || data.frag?.url
          const diagnostic = {
            type: data.type,
            details: data.details,
            fatal: data.fatal,
            status,
            file: url?.split(/[?#]/, 1)[0].split('/').pop(),
            playlist: data.context?.type ?? data.parent,
            group: data.context?.groupId,
            trackId: data.context?.id,
            level: data.level ?? data.context?.level,
            responseFormat: parsingError ? playlistResponseFormat(data.response?.data) : undefined,
            reason: (data.reason || data.error?.message)?.slice(0, 500),
          }
          reportClientError('video.hls', diagnostic, data.fatal ? 'ERROR' : 'WARN')
          if (!data.fatal) return

          const permanentHttpError = status != null && status >= 400 && status < 500
            && status !== 408 && status !== 429
          const canRetryNetwork = data.type === Hls.ErrorTypes.NETWORK_ERROR
            && !parsingError && !permanentHttpError && networkAttempts < 3
          const canRecoverMedia = data.type === Hls.ErrorTypes.MEDIA_ERROR
            && mediaAttempts < 1 && Boolean(video.error)

          if (canRetryNetwork || canRecoverMedia) {
            if (recoveryTimer !== undefined) return
            const delay = canRetryNetwork ? 1000 * 2 ** networkAttempts++ : 1000
            if (canRecoverMedia) mediaAttempts++
            recoveryTimer = setTimeout(() => {
              recoveryTimer = undefined
              if (stopped || hlsRef.current !== hls) return
              if (canRecoverMedia) {
                hls.recoverMediaError()
              } else if (data.details === Hls.ErrorDetails.MANIFEST_LOAD_ERROR
                || data.details === Hls.ErrorDetails.MANIFEST_LOAD_TIMEOUT) {
                hls.loadSource(src)
              } else {
                hls.startLoad()
              }
            }, delay)
            return
          }

          console.error('[VideoPlayer][HLS] playback stopped', diagnostic)
          setPlaybackError(parsingError ? 'The HLS playlist is invalid.' : 'Playback could not start or continue.')
          retryPosition.current = { src, time: video.currentTime || (restarted.current ? 0 : resumeTime) }
          hls.destroy()
          hlsRef.current = null
        })

        // Use plain src; Authorization header is injected via xhrSetup for all HLS requests
        hls.loadSource(src)
        hls.attachMedia(video)
      } else {
        console.warn(
          '[VideoPlayer][HLS] Hls.isSupported() returned false — this browser lacks the ' +
          'MediaSource support HLS.js needs. Falling back to native <video src>, which only ' +
          'plays HLS natively in Safari; on Chromium-based browsers (incl. RPi) this silently ' +
          'fails after a single manifest request.'
        )
        const token = localStorage.getItem('token')
        const srcWithToken = appendToken(src, token)
        video.src = srcWithToken
        if (resumeTime > 5) {
          video.addEventListener('loadedmetadata', restorePosition, { once: true })
        }
      }

      return () => {
        hlsRef.current?.destroy()
        hlsRef.current = null
        video.removeEventListener('error', onNativeError)
        video.removeEventListener('loadedmetadata', restorePosition)
        setAudioTracks([])
        setActiveAudioTrack(-1)
        setShowAudioMenu(false)
      }
    } else {
      // MP4 — plain native playback; append token via query parameter since headers can't be sent
      const token = localStorage.getItem('token')
      const srcWithToken = appendToken(src, token)
      video.src = srcWithToken
      if (resumeTime > 5) {
        video.addEventListener('loadedmetadata', restorePosition, { once: true })
      }
      return () => {
        video.removeEventListener('error', onNativeError)
        video.removeEventListener('loadedmetadata', restorePosition)
        setAudioTracks([])
        setActiveAudioTrack(-1)
        setShowAudioMenu(false)
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, format, retryCount])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    const onTimeUpdate = () => {
      setCurrentTime(video.currentTime)
      if (video.buffered.length > 0) setBuffered(video.buffered.end(video.buffered.length - 1))
      onProgressRef.current?.(video.currentTime)
    }
    const onDurationChange = () => setDuration(isFinite(video.duration) ? video.duration : 0)
    const onVideoEnded = () => { setPlaying(false); onEnded?.() }
    const onVolumeChange = () => { setVolume(video.volume); setMuted(video.muted) }
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement)

    video.addEventListener('play', onPlay)
    video.addEventListener('pause', onPause)
    video.addEventListener('timeupdate', onTimeUpdate)
    video.addEventListener('durationchange', onDurationChange)
    video.addEventListener('ended', onVideoEnded)
    video.addEventListener('volumechange', onVolumeChange)
    document.addEventListener('fullscreenchange', onFsChange)

    return () => {
      video.removeEventListener('play', onPlay)
      video.removeEventListener('pause', onPause)
      video.removeEventListener('timeupdate', onTimeUpdate)
      video.removeEventListener('durationchange', onDurationChange)
      video.removeEventListener('ended', onVideoEnded)
      video.removeEventListener('volumechange', onVolumeChange)
      document.removeEventListener('fullscreenchange', onFsChange)
    }
  }, [onEnded])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    Array.from(video.textTracks).forEach((track) => {
      track.mode = track.language === activeSub ? 'showing' : 'hidden'
    })
  }, [activeSub])

  useEffect(() => {
    if (!subtitles.length) {
      setResolvedSubtitles([])
      return
    }
    const token = localStorage.getItem('token')
    const controller = new AbortController()
    const blobUrls: string[] = []

    Promise.all(subtitles.map(async (sub) => {
      const res = await fetch(sub.url, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        signal: controller.signal,
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const blob = await res.blob()
      const blobUrl = URL.createObjectURL(blob)
      blobUrls.push(blobUrl)
      return { ...sub, url: blobUrl }
    }))
      .then((tracks) => setResolvedSubtitles(tracks))
      .catch((err) => {
        if (err.name !== 'AbortError') console.error('Failed to load subtitles:', err)
      })

    return () => {
      controller.abort()
      blobUrls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [subtitles])

  const cycleSub = useCallback(() => {
    if (!subtitles.length) return
    const langs = subtitles.map((s) => s.lang)
    setActiveSub((prev) => {
      if (!prev) return langs[0]
      const idx = langs.indexOf(prev)
      return idx >= langs.length - 1 ? null : langs[idx + 1]
    })
  }, [subtitles])

  const selectAudioTrack = useCallback((index: number) => {
    if (hlsRef.current) {
      hlsRef.current.audioTrack = index
    }
    setActiveAudioTrack(index)
    setShowAudioMenu(false)
  }, [])

  const cycleAudio = useCallback(() => {
    if (!audioTracks.length || !hlsRef.current) return
    const currentIdx = hlsRef.current.audioTrack
    const currentIndexInArray = audioTracks.findIndex((t) => t.index === currentIdx)
    const nextItem = audioTracks[(currentIndexInArray + 1) % audioTracks.length]
    if (nextItem) {
      selectAudioTrack(nextItem.index)
    }
  }, [audioTracks, selectAudioTrack])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const v = videoRef.current
      if (!v) return
      switch (e.key) {
        case ' ':
          e.preventDefault()
          if (v.paused) {
            v.play()?.catch(() => {})
          } else {
            v.pause()
          }
          break
        case 'ArrowLeft': e.preventDefault(); v.currentTime = Math.max(0, v.currentTime - 5); break
        case 'ArrowRight': e.preventDefault(); v.currentTime = Math.min(v.duration || 0, v.currentTime + 5); break
        case 'f': case 'F': handleToggleFullscreen(); break
        case 'b': case 'B': cycleSub(); break
        case 'a': case 'A': cycleAudio(); break
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [cycleSub, cycleAudio, handleToggleFullscreen])

  const showControlsTemporarily = useCallback(() => {
    setShowControls(true)
    clearTimeout(hideTimerRef.current)
    hideTimerRef.current = setTimeout(() => setShowControls(false), 3000)
  }, [])

  const togglePlay = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) {
      v.play()?.catch(() => {})
    } else {
      v.pause()
    }
  }, [])

  const startOver = () => {
    const video = videoRef.current
    if (!video) return
    restarted.current = true
    retryPosition.current = null
    video.currentTime = 0
    setCurrentTime(0)
    onStartOver?.()
    video.play()?.catch(() => setShowControls(true))
  }

  const handleProgressClick = useCallback((e: React.MouseEvent) => {
    const bar = progressBarRef.current
    const v = videoRef.current
    if (!bar || !v || !duration) return
    const rect = bar.getBoundingClientRect()
    v.currentTime = ((e.clientX - rect.left) / rect.width) * duration
  }, [duration])

  return (
    <div
      ref={containerRef}
      className={`${styles.container} ${cssFullscreen ? styles.pseudoFullscreen : ''}`}
      onMouseMove={showControlsTemporarily}
      onMouseLeave={() => playing && setShowControls(false)}
    >
      <video
        preload="auto"
        ref={videoRef}
        className={styles.video}
        crossOrigin="anonymous"
        onClick={togglePlay}
        onDoubleClick={handleToggleFullscreen}
      >
        {resolvedSubtitles.map((sub) => (
          <track key={sub.lang} kind="subtitles" src={sub.url} srcLang={sub.lang} label={sub.label} />
        ))}
      </video>

      {playbackError && (
        <div className={styles.playbackError}>
          <p role="alert">{playbackError}</p>
          <Button variant="secondary" onClick={() => {
            retryPosition.current ??= { src, time: videoRef.current?.currentTime ?? startTime }
            setRetryCount((count) => count + 1)
          }}>Retry</Button>
        </div>
      )}

      <div
        className={`${styles.controls} ${showControls ? styles.visible : styles.hidden}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div ref={progressBarRef} className={styles.progressBar} onClick={handleProgressClick}>
          <div className={styles.progressBuffered} style={{ width: duration ? `${(buffered / duration) * 100}%` : '0%' }} />
          <div className={styles.progressFill} style={{ width: duration ? `${(currentTime / duration) * 100}%` : '0%' }} />
        </div>

        <div className={styles.controlsRow}>
          {hasPrev && <button className={styles.epNavBtn} onClick={onNavigatePrev} title="Previous episode">⏮</button>}

          <button className={styles.ctrlBtn} onClick={togglePlay} title={playing ? 'Pause (Space)' : 'Play (Space)'}>
            {playing ? '⏸' : '▶'}
          </button>

          {hasNext && <button className={styles.epNavBtn} onClick={onNavigateNext} title="Next episode">⏭</button>}

          <Button className={styles.ctrlBtn} variant="ghost" size="sm"
            onClick={startOver} title="Start over" aria-label="Start over">
            <FaUndo aria-hidden="true" />
          </Button>

          <span className={styles.timeDisplay}>{fmt(currentTime)} / {fmt(duration)}</span>

          <div className={styles.controlsRight}>
            {audioTracks.length > 0 && (
              <div className={styles.audioControl}>
                <button
                  className={`${styles.ctrlBtn} ${activeAudioTrack >= 0 ? styles.active : ''}`}
                  onClick={() => {
                    setShowAudioMenu((p) => !p)
                    setShowSubMenu(false)
                  }}
                  title="Audio track (A)"
                >🎧</button>
                {showAudioMenu && (
                  <div className={styles.audioMenu}>
                    {audioTracks.map((track) => (
                      <button
                        key={track.index}
                        className={activeAudioTrack === track.index ? styles.active : ''}
                        onClick={() => selectAudioTrack(track.index)}
                      >
                        {track.name || track.lang || `Track ${track.index + 1}`}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {resolvedSubtitles.length > 0 && (
              <div className={styles.subtitleControl}>
                <button
                  className={`${styles.ctrlBtn} ${activeSub ? styles.active : ''}`}
                  onClick={() => {
                    setShowSubMenu((p) => !p)
                    setShowAudioMenu(false)
                  }}
                  title="Subtitles (B)"
                >CC</button>
                {showSubMenu && (
                  <div className={styles.subtitleMenu}>
                    <button className={!activeSub ? styles.active : ''} onClick={() => { setActiveSub(null); setShowSubMenu(false) }}>Off</button>
                    {resolvedSubtitles.map((sub) => (
                      <button key={sub.lang} className={activeSub === sub.lang ? styles.active : ''} onClick={() => { setActiveSub(sub.lang); setShowSubMenu(false) }}>
                        {sub.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <input
              type="range" min="0" max="1" step="0.05"
              value={muted ? 0 : volume}
              className={styles.volumeSlider}
              onChange={(e) => {
                const val = parseFloat(e.target.value)
                if (videoRef.current) videoRef.current.volume = val
                setVolume(val)
              }}
              title="Volume"
            />

            <button className={styles.ctrlBtn} onClick={handleToggleFullscreen} title="Fullscreen (F)">
              {isFullscreen || cssFullscreen ? '⊡' : '⊞'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
})

VideoPlayer.displayName = 'VideoPlayer'
export default VideoPlayer
