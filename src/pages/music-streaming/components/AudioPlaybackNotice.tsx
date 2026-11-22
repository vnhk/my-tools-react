import {Button} from '../../../components/ui/Button'
import styles from './AudioPlaybackNotice.module.css'

export function AudioPlaybackNotice({message, onRetry, onDismiss}: {
    message: string; onRetry: () => void; onDismiss: () => void
}) {
    return <div className={styles.notice} role="alert">
        <p>{message}</p>
        <Button variant="primary" onClick={onRetry} autoFocus>Play</Button>
        <Button onClick={onDismiss}>Dismiss</Button>
    </div>
}
