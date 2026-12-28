import { TrackFields, MusicNotice, AudioFileField } from './MusicFields'
import { useState } from 'react'
import { DynamicFormDialog } from '../../components/ui/DynamicFormDialog'
import { Button } from '../../components/ui/Button'
import { useNotification } from '../../components/ui/Notification'
import { addTrackToAlbum } from './api'
import type { AudioAlbum, AudioTrack } from './types'

interface Props {
  album: AudioAlbum
  onClose: () => void
  onAdded: (track: AudioTrack) => void
}

export function AddTrackDialog({ album, onClose, onAdded }: Props) {
  const { showNotification } = useNotification()
  const [busy, setBusy] = useState(false)

  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState(album.artist)
  const [trackNumber, setTrackNumber] = useState<string>(String(album.tracks.length + 1))
  const [genres, setGenres] = useState(album.genres ? album.genres.join(', ') : '')
  const [file, setFile] = useState<File | null>(null)

  const handleSubmit = async () => {
    if (!file) {
      showNotification('Please select an audio file (.mp3, .flac, .wav, etc.)', 'error')
      return
    }

    setBusy(true)
    try {
      const res = await addTrackToAlbum(
        album.id,
        file,
        title.trim() || undefined,
        artist.trim() || undefined,
        trackNumber ? Number(trackNumber) : undefined,
        genres.trim() || undefined
      )

      showNotification(`Track "${res.data.title}" added`, 'success')
      onAdded(res.data)
      onClose()
    } catch {
      showNotification('Failed to add track', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <DynamicFormDialog
      open
      title={`Add Track to: ${album.title}`}
      onClose={onClose}
      width="min(90vw, 540px)"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={busy}>
            {busy ? 'Adding…' : 'Add Track'}
          </Button>
        </>
      }
    >
      <MusicNotice>
        Leave fields blank to use the file’s ID3 tags. Entered values update the ID3 tags in the MP3 file.
      </MusicNotice>

      <AudioFileField file={file} onChange={setFile} />

      <TrackFields artist={[artist, setArtist]} title={[title, setTitle]} genres={[genres, setGenres]}
        trackNumber={[trackNumber, setTrackNumber]} />
    </DynamicFormDialog>
  )
}
