import { useState } from 'react'
import { apiError } from '../../../api/errors'
import { TextField } from '../../../components/fields/TextField'
import { DynamicFormDialog } from '../../../components/ui/DynamicFormDialog'
import { useNotification } from '../../../components/ui/Notification'
import { savePosterByUrl } from '../api'
import layout from '../../../styles/layout.module.css'

interface Props {
  productionName: string
  hasPoster: boolean
  onClose: () => void
  onSaved: () => void
}

export function PosterUrlDialog({ productionName, hasPoster, onClose, onSaved }: Props) {
  const { showNotification } = useNotification()
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')

  const save = async () => {
    if (!/^https:\/\/[^/\s]+/i.test(url.trim())) {
      setError('Enter a direct HTTPS image URL.')
      return
    }
    setError('')
    try {
      await savePosterByUrl(productionName, url, hasPoster, 'manual')
      showNotification('Poster saved', 'success')
      onSaved()
    } catch (reason) {
      setError(apiError(reason, 'Could not save this poster. Check the image URL and try again.'))
    }
  }

  return (
    <DynamicFormDialog open submitOnEnter title="Add poster by URL" width="min(92vw, 480px)"
      onClose={onClose} onConfirm={save} confirmLabel={hasPoster ? 'Replace poster' : 'Save poster'}>
      <TextField autoFocus label="Poster URL" inputMode="url" autoCapitalize="none" spellCheck={false}
        autoComplete="off" placeholder="https://example.com/poster.jpg" value={url} error={error}
        onChange={event => { setUrl(event.target.value); setError('') }} />
      <span className={layout.muted}>Paste a direct HTTPS link to a JPEG, PNG or WebP image up to 10 MB and 24 MP.
        The image will be compressed and saved as a JPEG.</span>
      {hasPoster && <strong className={layout.bodyText}>This will replace the current poster for {productionName}.</strong>}
    </DynamicFormDialog>
  )
}
