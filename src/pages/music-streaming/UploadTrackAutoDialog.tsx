import { Checkbox } from '../../components/fields/Checkbox'
import { MusicNotice, AudioFileField } from './MusicFields'
import { useState } from 'react'
import { DynamicFormDialog } from '../../components/ui/DynamicFormDialog'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/fields/TextField'
import { NumberField } from '../../components/fields/NumberField'
import { useNotification } from '../../components/ui/Notification'
import { uploadTrackAuto } from './api'
import type { AudioTrack } from './types'

interface Props {
  onClose: () => void
  onUploaded: (track: AudioTrack) => void
}

export function UploadTrackAutoDialog({ onClose, onUploaded }: Props) {
  const { showNotification } = useNotification()
  const [busy, setBusy] = useState(false)

  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [album, setAlbum] = useState('')
  const [genre, setGenre] = useState('')
  const [trackNumber, setTrackNumber] = useState<string>('')
  const [isSingle, setIsSingle] = useState(false)
  const [file, setFile] = useState<File | null>(null)

  const handleSubmit = async () => {
    if (!file) {
      showNotification('Please select an audio file (.mp3, .flac, etc.)', 'error')
      return
    }

    setBusy(true)
    try {
      const res = await uploadTrackAuto(
        file,
        title.trim() || undefined,
        artist.trim() || undefined,
        album.trim() || undefined,
        genre.trim() || undefined,
        trackNumber ? Number(trackNumber) : undefined,
        isSingle
      )

      showNotification(`Track "${res.data.title}" successfully added`, 'success')
      onUploaded(res.data)
      onClose()
    } catch {
      showNotification('Failed to upload track', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <DynamicFormDialog
      open
      title="Quick Track Upload (Auto-detect)"
      onClose={onClose}
      width="min(90vw, 560px)"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={busy}>
            {busy ? 'Uploading…' : 'Upload Track'}
          </Button>
        </>
      }
    >
      <MusicNotice>
        Leave fields blank to read the artist, album and title from ID3 tags. Entered values overwrite the tags. The track is placed in its matching album.
      </MusicNotice>

      <AudioFileField file={file} onChange={setFile} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <TextField
          label="Artist (optional)"
          value={artist}
          onChange={(e) => setArtist(e.target.value)}
          placeholder="from file tags"
        />
        <TextField
          label="Album (optional)"
          value={album}
          onChange={(e) => setAlbum(e.target.value)}
          placeholder="from file tags"
          disabled={isSingle}
        />
      </div>

      <Checkbox checked={isSingle} onChange={event => setIsSingle(event.target.checked)}
        label="This is a single / loose track (assign to Singles directory)" />

      <TextField
        label="Track Title (optional)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="from tags or filename"
      />

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
        <TextField
          label="Genre (optional)"
          value={genre}
          onChange={(e) => setGenre(e.target.value)}
        />
        <NumberField
          label="Track Number"
          value={trackNumber === '' ? '' : Number(trackNumber)}
          min={1}
          max={999}
          onChange={(v) => setTrackNumber(v === '' ? '' : String(v))}
        />
      </div>
    </DynamicFormDialog>
  )
}
