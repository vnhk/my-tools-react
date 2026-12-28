import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/fields/TextField'
import { mediaTime } from '../../utils/mediaTime'
import type { RemoteStatus } from '../../common/hooks/useRemoteControl'
import styles from './RemoteControlPage.module.css'

type Send = (action: string, data?: Record<string, unknown>) => void
export interface PlaybackProps {
  connected: boolean
  send: Send
  status: RemoteStatus | null
}

export function commandButton(connected: boolean, send: Send) {
  return (label: string, action: string, data?: Record<string, unknown>, large = false) => (
    <Button className={large ? styles.remoteBtnLg : styles.remoteBtn} disabled={!connected}
      onClick={() => send(action, data)}>{label}</Button>
  )
}

export function SeekBar({ connected, send, status }: PlaybackProps) {
  const [preview, setPreview] = useState<number | null>(null)
  if (!status) return null
  const time = preview ?? (status.currentTime || 0)
  const commit = () => {
    if (connected && preview != null) send('SEEK_TO', { currentTime: preview })
    setPreview(null)
  }
  return <>
    <TextField type="range" className={styles.seekBar} aria-label="Seek" disabled={!connected}
      min={0} max={Math.max(status.duration || 1, 1)} step={1} value={time}
      onChange={event => setPreview(Number(event.target.value))}
      onMouseUp={commit} onTouchEnd={commit} onKeyUp={commit} />
    <div className={styles.seekTimes}>
      <span>{mediaTime(time)}</span><span>{mediaTime(status.duration)}</span>
    </div>
  </>
}
