import { FileField } from '../../components/fields/FileField'
import { Checkbox } from '../../components/fields/Checkbox'
import styles from './MusicFields.module.css'
import { TextField } from '../../components/fields/TextField'
import { TextArea } from '../../components/fields/TextArea'
import { NumberField } from '../../components/fields/NumberField'

type Binding = [string, (value: string) => void]
interface Metadata {
  artist: Binding
  title: Binding
  genres: Binding
}

function text([value, set]: Binding) {
  return { value, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(event.target.value) }
}

function numeric([value, set]: Binding) {
  return { value: value === '' ? '' : Number(value), onChange: (next: number | '') => set(String(next)) }
}

export function AlbumFields({ artist, title, genres, year, description, adding }: Metadata & {
  year: Binding; description: Binding; adding?: boolean
}) {
  return <>
    <TextField label={adding ? 'Artist / Band *' : 'Artist *'} {...text(artist)} autoFocus={adding}
      placeholder={adding ? 'e.g. Queen, Ludwig van Beethoven' : undefined} />
    <TextField label="Album Title *" {...text(title)} placeholder={adding ? 'e.g. A Night at the Opera' : undefined} />
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
      <NumberField label="Release Year" min={1000} max={2100} {...numeric(year)} />
      <TextField label="Genres (comma-separated)" {...text(genres)} placeholder={adding ? 'Rock, Progressive Rock' : undefined} />
    </div>
    <TextArea label={adding ? 'Description / Notes' : 'Description'} {...text(description)}
      placeholder={adding ? 'Optional album description...' : undefined} />
  </>
}

export function TrackFields({ artist, title, genres, trackNumber, year }: Metadata & {
  trackNumber: Binding; year?: Binding
}) {
  const artistField = <TextField label="Track Artist" {...text(artist)} />
  return <>
    <TextField label={year ? 'Track Title *' : 'Track Title (optional)'} {...text(title)}
      autoFocus={!!year} placeholder={year ? undefined : 'e.g. Bohemian Rhapsody'} />
    {year && artistField}
    <div style={{ display: 'grid', gridTemplateColumns: year ? '1fr 1fr' : '2fr 1fr', gap: 12 }}>
      {!year && artistField}
      <NumberField label="Track Number" min={1} max={999} {...numeric(trackNumber)} />
      {year && <NumberField label="Year" min={1000} max={2100} {...numeric(year)} />}
    </div>
    <TextField label="Genres (comma-separated)" placeholder="e.g. Soundtrack, Classical, Instrumental" {...text(genres)} />
  </>
}

export function AudioFileField({file, onChange}: {file: File | null; onChange: (file: File | null) => void}) {
  return <FileField label="Audio File" required accept="audio/*,.mp3,.flac,.wav,.m4a,.ogg"
    value={file} onChange={onChange} placeholder="Click or drag & drop audio track here"
    subText="Supported formats include MP3, FLAC, WAV, M4A and OGG." />
}

export function MusicNotice({children, warning}: {children: React.ReactNode; warning?: boolean}) {
  return <div className={styles.notice} data-warning={warning}>{children}</div>
}

export function ImportOption({title, checked, onChange, children}: {
  title: string
  checked: boolean
  onChange: (checked: boolean) => void
  children: React.ReactNode
}) {
  return <div className={styles.option}>
    <Checkbox label={title} checked={checked} onChange={event => onChange(event.target.checked)} />
    <p>{children}</p>
  </div>
}
