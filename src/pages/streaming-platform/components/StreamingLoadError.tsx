import { Button, ButtonLink } from '../../../components/ui/Button'
import styles from '../ProductionDetailsPage.module.css'

export function StreamingLoadError({ onRetry, production }: { onRetry: () => void, production?: string }) {
  return (
    <div role="alert" className={styles.loadError}>
      <p>{production ? 'Could not load this video.' : 'Could not load production details.'}</p>
      <div className={styles.errorActions}>
        <Button variant="primary" onClick={onRetry}>Retry</Button>
        <ButtonLink to={production ? `/streaming/production/${encodeURIComponent(production)}` : '/streaming'}>
          {production ? 'Back to details' : 'Back to library'}
        </ButtonLink>
      </div>
    </div>
  )
}
