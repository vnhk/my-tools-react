import {useCallback, useEffect, useRef, useState} from 'react'
import client from '../../api/client'
import {reportClientLog} from '../../diagnostics/clientLogs'

// Generic room-id WebSocket relay pairing a phone ("remote"/pilot) to this
// browser tab (the "TV"). The backend is a dumb JSON relay (one TV session +
// one REMOTE session per roomId) — any app can define its own action/payload
// shapes on top without backend changes. Originally streaming-platform-only;
// promoted here so invest-track/files-storage can reuse the same pairing.

export interface AudioTrackInfo {
    index: number
    name: string
    lang?: string
}

export interface RemoteCommand {
    action: string
    relative?: number
    url?: string
    index?: number
    trackType?: string
    lang?: string | null
    // Invest-track remote-control payload fields
    key?: string
    months?: { key: string; label: string }[]
    expandedKeys?: string[]
    // Files-storage remote-control payload fields
    fileId?: string
    viewerType?: string
    filename?: string
    path?: string
    // Music remote-control payload fields
    artist?: string
    albumTitle?: string
    albumId?: string
    trackId?: string
    playlistId?: string
    coverUrl?: string
    repeatMode?: 'off' | 'all' | 'one'
    isShuffle?: boolean
    isMixerEnabled?: boolean
    visualizerMode?: 'bars' | 'mirror' | 'wave'
    showTvView?: boolean
    // STATUS payload fields (TV -> remote)
    playing?: boolean
    currentTime?: number
    duration?: number
    title?: string
    audioTracks?: AudioTrackInfo[]
    activeAudioTrack?: number
    subtitleLangs?: string[]
    activeSubtitle?: string | null
}

export interface RemoteStatus {
    playing: boolean
    currentTime: number
    duration: number
    title?: string
    audioTracks?: AudioTrackInfo[]
    activeAudioTrack?: number
    subtitleLangs?: string[]
    activeSubtitle?: string | null
    // Music remote status
    artist?: string
    albumTitle?: string
    albumId?: string
    trackId?: string
    coverUrl?: string
    repeatMode?: 'off' | 'all' | 'one'
    isShuffle?: boolean
    isMixerEnabled?: boolean
    visualizerMode?: 'bars' | 'mirror' | 'wave'
    showTvView?: boolean
}

// Room ID this browser tab (the "TV") is/would be reachable at. Generated once
// per tab and reused across the login and app pages so a QR login can
// pre-announce it to the server before the receiver mounts.
const TV_ROOM_ID_KEY = 'streaming.roomId'

export function getOrCreateRoomId(): string {
    const stored = sessionStorage.getItem(TV_ROOM_ID_KEY)
    if (stored) return stored
    const id = String(Math.floor(10_000 + Math.random() * 90_000))
    sessionStorage.setItem(TV_ROOM_ID_KEY, id)
    return id
}

// Room ID the remote (pilot) page last connected to — persisted so it can
// auto-reconnect after the browser is closed/reopened or paired via QR login.
export const REMOTE_LAST_ROOM_ID_KEY = 'remoteControl.lastRoomId'

function connectionTrace(roomId: string, deviceType: 'TV' | 'REMOTE', retry: number) {
    const attemptId = Array.from(crypto.getRandomValues(new Uint32Array(2)), n => n.toString(16).padStart(8, '0')).join('')
    const started = Date.now()
    const trace = (event: string, details: Record<string, unknown> = {}, level: 'DEBUG' | 'WARN' = 'DEBUG') =>
        reportClientLog('remote.ws.' + event, {
            attemptId, roomId, deviceType, retry, elapsedMs: Date.now() - started,
            online: navigator.onLine, visibility: document.visibilityState, ...details,
        }, level)

    async function fetchKey() {
        try {
            const res = await client.post<{ key: string }>('/streaming/remote-control/key', {roomId, attemptId, deviceType})
            if (res.data?.key) return res.data.key
            trace('keyMissing', {status: res.status}, 'WARN')
        } catch (error) {
            trace('keyFailed', {error: error instanceof Error ? error.name : 'unknown'}, 'WARN')
        }
        return null
    }

    function open(key: string | null) {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
        const credential = key ?? localStorage.getItem('token') ?? undefined
        const params = new URLSearchParams({roomId, deviceType, attemptId})
        if (credential) params.set('key', credential)
        trace('connecting', {protocol, host: window.location.host, auth: key ? 'one-time' : credential ? 'fallback' : 'missing'})
        try {
            const ws = new WebSocket(`${protocol}//${window.location.host}/ws/remote-control?${params}`)
            ws.addEventListener('open', () => trace('open'))
            ws.addEventListener('error', () => trace('error', {readyState: ws.readyState}, 'WARN'))
            ws.addEventListener('close', e => trace('close', {
                code: e.code, wasClean: e.wasClean, reason: e.reason,
            }, e.wasClean ? 'DEBUG' : 'WARN'))
            return ws
        } catch (error) {
            trace('constructionFailed', {error: error instanceof Error ? error.name : 'unknown'}, 'WARN')
            throw error
        }
    }

    return {trace, fetchKey, open}
}

export function useRemoteControlReceiver(onCommand: (cmd: RemoteCommand) => void) {
    const [roomId] = useState(getOrCreateRoomId)
    const wsRef = useRef<WebSocket | null>(null)
    const timerRef = useRef<ReturnType<typeof setTimeout>>()
    const onCommandRef = useRef(onCommand)
    onCommandRef.current = onCommand
    const keyRef = useRef<string | null>(null)
    const retriesRef = useRef(0)

    useEffect(() => {
        let mounted = true
        const connect = async () => {
            if (!mounted) return
            const {trace, fetchKey, open} = connectionTrace(roomId, 'TV', retriesRef.current)
            if (!keyRef.current) keyRef.current = await fetchKey()
            if (!mounted) {
                trace('cancelled')
                return
            }
            const ws = open(keyRef.current)
            wsRef.current = ws
            ws.onmessage = (e) => {
                try {
                    onCommandRef.current(JSON.parse(e.data) as RemoteCommand)
                } catch (_err) {
                    void _err
                }
            }
            ws.onopen = () => {
                retriesRef.current = 0
            }
            ws.onerror = () => {
                ws.close()
            }
            ws.onclose = () => {
                if (!mounted) return
                // The WS key is single-use with a short TTL — whatever we had
                // (consumed or expired) is invalid for the next attempt, so a
                // fresh one must be fetched or every reconnect fails forever.
                keyRef.current = null
                retriesRef.current++
                const delay = Math.min(30_000, 3_000 * Math.pow(2, retriesRef.current - 1))
                trace('retry', {delayMs: delay})
                timerRef.current = setTimeout(connect, delay)
            }
        }
        void connect()
        return () => {
            mounted = false
            clearTimeout(timerRef.current)
            if (wsRef.current) {
                wsRef.current.onclose = null;
                wsRef.current.close()
            }
        }
    }, [roomId])

    const send = useCallback((data: Partial<RemoteCommand> & { action: string }) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(data))
        }
    }, [])

    return {roomId, send}
}

// onMessage fires for every TV -> remote payload (including STATUS) — lets a
// non-streaming tab (e.g. invest-track's month list) react to its own custom
// action types that don't fit the STATUS/RemoteStatus shape.
export function useRemoteControlSender(roomId: string | null, onMessage?: (cmd: RemoteCommand) => void) {
    const wsRef = useRef<WebSocket | null>(null)
    const [connected, setConnected] = useState(false)
    const [status, setStatus] = useState<RemoteStatus | null>(null)
    const keyRef = useRef<string | null>(null)
    const retriesRef = useRef(0)
    const reconnectTimerRef = useRef<ReturnType<typeof setTimeout>>()
    const forceReconnectRef = useRef<() => void>(() => {
    })
    const onMessageRef = useRef(onMessage)
    onMessageRef.current = onMessage

    useEffect(() => {
        if (!roomId) return
        let mounted = true

        const connect = async () => {
            const {trace, fetchKey, open} = connectionTrace(roomId, 'REMOTE', retriesRef.current)
            if (!keyRef.current) keyRef.current = await fetchKey()
            if (!mounted) {
                trace('cancelled')
                return
            }
            const ws = open(keyRef.current)
            wsRef.current = ws
            ws.onopen = () => {
                setConnected(true);
                retriesRef.current = 0
            }
            ws.onmessage = (e) => {
                try {
                    const data = JSON.parse(e.data) as RemoteCommand
                    onMessageRef.current?.(data)
                    if (data.action === 'STATUS') {
                        setStatus({
                            playing: !!data.playing,
                            currentTime: data.currentTime ?? 0,
                            duration: data.duration ?? 0,
                            title: data.title,
                            audioTracks: data.audioTracks,
                            activeAudioTrack: data.activeAudioTrack,
                            subtitleLangs: data.subtitleLangs,
                            activeSubtitle: data.activeSubtitle,
                        })
                    }
                } catch (_err) {
                    void _err
                }
            }
            ws.onerror = () => {
                ws.close()
            }
            ws.onclose = () => {
                if (!mounted) return
                setConnected(false)
                setStatus(null)
                wsRef.current = null
                // Same one-time, short-TTL key issue as the TV side — must be
                // cleared so the next attempt fetches a fresh one instead of
                // retrying forever with an already-invalid key.
                keyRef.current = null
                retriesRef.current++
                const delay = Math.min(30_000, 3_000 * Math.pow(2, retriesRef.current - 1))
                trace('retry', {delayMs: delay})
                reconnectTimerRef.current = setTimeout(connect, delay)
            }
        }

        // Mobile browsers suspend the socket (and its timers) while the screen is
        // locked or the tab is backgrounded. On resume, reconnect immediately
        // instead of waiting out the backoff delay from before it was suspended.
        forceReconnectRef.current = () => {
            if (wsRef.current?.readyState === WebSocket.OPEN) return
            clearTimeout(reconnectTimerRef.current)
            retriesRef.current = 0
            void connect()
        }

        const handleWake = () => {
            if (document.visibilityState === 'visible') forceReconnectRef.current()
        }

        void connect()
        document.addEventListener('visibilitychange', handleWake)
        window.addEventListener('focus', handleWake)
        window.addEventListener('online', handleWake)

        return () => {
            mounted = false
            document.removeEventListener('visibilitychange', handleWake)
            window.removeEventListener('focus', handleWake)
            window.removeEventListener('online', handleWake)
            clearTimeout(reconnectTimerRef.current)
            if (wsRef.current) {
                wsRef.current.onclose = null;
                wsRef.current.close();
                setConnected(false)
            }
        }
    }, [roomId])

    const send = useCallback((action: string, data?: Partial<RemoteCommand>) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({action, ...data}))
        }
    }, [])

    return {connected, send, status}
}
