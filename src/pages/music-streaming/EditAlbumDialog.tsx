import { AlbumFields, MusicNotice } from './MusicFields'
import { useState } from 'react'
import { DynamicFormDialog } from '../../components/ui/DynamicFormDialog'
import { Button } from '../../components/ui/Button'
import { useNotification } from '../../components/ui/Notification'
import { updateAlbum } from './api'
import type { AudioAlbum } from './types'

interface Props {
  album: AudioAlbum
  onClose: () => void
  onUpdated: (album: AudioAlbum) => void
}

export function EditAlbumDialog({ album, onClose, onUpdated }: Props) {
  const { showNotification } = useNotification()
  const [busy, setBusy] = useState(false)

  const [title, setTitle] = useState(album.title)
  const [artist, setArtist] = useState(album.artist)
  const [releaseYear, setReleaseYear] = useState<string>(
    album.releaseYear !== undefined ? String(album.releaseYear) : ''
  )
  const [genres, setGenres] = useState(album.genres ? album.genres.join(', ') : '')
  const [description, setDescription] = useState(album.description || '')

  const handleSubmit = async () => {
    if (!title.trim() || !artist.trim()) {
      showNotification('Title and artist are required', 'error')
      return
    }

    setBusy(true)
    try {
      const genreList = genres.trim()
        ? genres.split(',').map((g) => g.trim()).filter(Boolean)
        : ['Unknown']

      const updated = await updateAlbum(album.id, {
        title: title.trim(),
        artist: artist.trim(),
        releaseYear: releaseYear ? Number(releaseYear) : undefined,
        genres: genreList,
        description: description.trim(),
      })

      showNotification('Album and ID3 tags updated across all tracks', 'success')
      onUpdated(updated.data)
      onClose()
    } catch {
      showNotification('Failed to update album', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <DynamicFormDialog
      open
      title={`Edit Album: ${album.title}`}
      onClose={onClose}
      width="min(90vw, 600px)"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={busy}>
            {busy ? 'Saving…' : 'Save Changes'}
          </Button>
        </>
      }
    >
      <MusicNotice warning>
        Changing the artist, album title, genre or year updates ID3 tags on all MP3 files in the album and renames its folder.
      </MusicNotice>

      <AlbumFields artist={[artist, setArtist]} title={[title, setTitle]} genres={[genres, setGenres]}
        year={[releaseYear, setReleaseYear]} description={[description, setDescription]} />
    </DynamicFormDialog>
  )
}
