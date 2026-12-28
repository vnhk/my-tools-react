import { Button } from '../../components/ui/Button'
import type { PlaybackProps } from './PlaybackControls'
import styles from './RemoteControlPage.module.css'

export function commandButton(connected: boolean, send: PlaybackProps['send']) {
  return (label: string, action: string, data?: Record<string, unknown>, large = false) => (
    <Button className={large ? styles.remoteBtnLg : styles.remoteBtn} disabled={!connected}
      onClick={() => send(action, data)}>{label}</Button>
  )
}
