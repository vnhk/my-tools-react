import { Button } from '../../components/ui/Button'
import { Checkbox } from '../../components/fields/Checkbox'
import { changeExclusions, playlistCandidates, trackKey } from './playlistTracks'
import { mediaTime as formatDuration } from '../../utils/mediaTime'
import { useState, useMemo } from 'react'
import { DynamicFormDialog } from '../../components/ui/DynamicFormDialog'
import { ColumnVisibilityChooser } from '../../components/table/ColumnVisibilityChooser'
import { TextField } from '../../components/fields/TextField'
import { TextArea } from '../../components/fields/TextArea'
import { useNotification } from '../../components/ui/Notification'
import { savePlaylist } from './api'
import type { AudioPlaylist, AudioTrack } from './types'
import { useColumnVisibility, type ColumnVisibilityOption } from '../../hooks/useColumnVisibility'
import { FaTrash, FaUndo, FaFilter } from 'react-icons/fa'
import styles from './CreatePlaylistDialog.module.css'

const PLAYLIST_COLUMNS: ColumnVisibilityOption[] = [
  { key: 'number', label: 'Track Number' }, { key: 'title', label: 'Track Title & Artist' },
  { key: 'album', label: 'Album' }, { key: 'genre', label: 'Genre' },
  { key: 'duration', label: 'Duration' }, { key: 'action', label: 'Action', required: true },
]

interface Props {
  onClose: () => void
  onSaved: (playlist: AudioPlaylist) => void
  allTracks: AudioTrack[]
  availableGenres: string[]
  initialPlaylist?: AudioPlaylist | null
}

export function CreatePlaylistDialog({
  onClose,
  onSaved,
  allTracks,
  availableGenres,
  initialPlaylist,
}: Props) {
  const { showNotification } = useNotification()
  const columnVisibility = useColumnVisibility('playlist-track-curation', PLAYLIST_COLUMNS)
  const [saving, setSaving] = useState(false)

  // Basic metadata
  const [name, setName] = useState(initialPlaylist?.name || '')
  const [description, setDescription] = useState(initialPlaylist?.description || '')

  // Filter criteria
  const [searchQuery, setSearchQuery] = useState(initialPlaylist?.filters?.query || '')
  const [selectedGenres, setSelectedGenres] = useState<string[]>(
    initialPlaylist?.filters?.genres || []
  )

  // Track curation: set of excluded metadataIds
  const [excludedIds, setExcludedIds] = useState<Set<string>>(() => {
    if (!initialPlaylist?.trackMetadataIds) return new Set()
    const saved = new Set(initialPlaylist.trackMetadataIds)
    return new Set(allTracks.map(trackKey).filter(id => !saved.has(id)))
  })
  const [included, setIncluded] = useState(true)
  const candidates = useMemo(() => playlistCandidates(allTracks, searchQuery, selectedGenres),
    [allTracks, searchQuery, selectedGenres])
  const {includedTracks, excludedTracks} = useMemo(() => {
    const includedTracks: AudioTrack[] = []
    const excludedTracks: AudioTrack[] = []
    for (const track of candidates) {
      const group = excludedIds.has(trackKey(track)) ? excludedTracks : includedTracks
      group.push(track)
    }
    return {includedTracks, excludedTracks}
  }, [candidates, excludedIds])
  const visibleTracks = included ? includedTracks : excludedTracks
  const move = (tracks: AudioTrack[]) => setExcludedIds(previous => changeExclusions(previous, tracks, included))
  const handleToggleGenre = (genre: string) => {
    setSelectedGenres(prev => prev.includes(genre) ? prev.filter(value => value !== genre) : [...prev, genre])
  }

  const handleSave = async () => {
    if (!name.trim()) {
      showNotification('Please enter a playlist name', 'warning')
      return
    }

    if (includedTracks.length === 0) {
      showNotification('Playlist must contain at least one track', 'warning')
      return
    }

    const metadataIds = includedTracks
      .map(trackKey)
      .filter((id): id is string => Boolean(id))

    setSaving(true)
    try {
      const res = await savePlaylist({
        id: initialPlaylist?.id,
        name: name.trim(),
        description: description.trim() || undefined,
        filters: {
          genres: selectedGenres.length > 0 ? selectedGenres : undefined,
          query: searchQuery.trim() || undefined,
        },
        trackMetadataIds: metadataIds,
      })

      showNotification(
        initialPlaylist ? 'Playlist updated successfully!' : 'Playlist created successfully!',
        'success'
      )
      onSaved(res.data)
      onClose()
    } catch {
      showNotification('Failed to save playlist', 'error')
    } finally {
      setSaving(false)
    }
  }

  const totalDuration = includedTracks.reduce((acc, t) => acc + (t.durationSeconds || 0), 0)

  return (
    <DynamicFormDialog
      open={true}
      title={initialPlaylist ? 'Edit Playlist' : 'Create Playlist from Search / Filters'}
      onClose={onClose}
      onConfirm={handleSave}
      confirmLabel={saving ? 'Saving…' : initialPlaylist ? 'Save Changes' : 'Create Playlist'}
      width="min(94vw, 880px)"
    >
      <div className={styles.container}>
        {/* Playlist metadata */}
        <div className={styles.section}>
          <TextField
            label="Playlist Name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. 80s Rock & Pop Favorites"
            autoFocus
          />
          <TextArea
            label="Description (Optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe this playlist..."
          />
        </div>

        {/* Filter criteria */}
        <div className={styles.section}>
          <div className={styles.sectionTitle}>
            <span>
              <FaFilter style={{ marginRight: 6 }} /> Search & Genre Filters
            </span>
          </div>

          <div className={styles.filterPanel}>
            {/* Search query input */}
            <div style={{ position: 'relative' }}>
              <TextField
                label="Search by Track, Artist or Album"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. Queen, Highway, Live..."
              />
            </div>

            {/* Genre checkboxes (OR condition) */}
            <div className={styles.section}>
              <div className={styles.filterControlsRow}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                  Genres (Match if at least one selected genre matches):
                </span>
                <div style={{ display: 'flex', gap: 12 }}>
                  <Button size="sm" onClick={() => setSelectedGenres([...availableGenres])}>Select All</Button>
                  <Button size="sm" variant="ghost" onClick={() => setSelectedGenres([])}>Clear All</Button>
                </div>
              </div>

              {availableGenres.length === 0 ? (
                <div className={styles.hint}>No genres available in library.</div>
              ) : (
                <div className={styles.genreGrid}>
                  {availableGenres.map(genre => (
                    <Checkbox key={genre} label={genre} checked={selectedGenres.includes(genre)}
                      onChange={() => handleToggleGenre(genre)} />
                  ))}
                </div>
              )}
              <div className={styles.hint}>
                {selectedGenres.length === 0
                  ? 'No genres selected: all library genres are matched.'
                  : `Filtered by ${selectedGenres.length} genre(s): tracks with at least one matching genre are included.`}
              </div>
            </div>
          </div>
        </div>

        {/* Curation & Results List */}
        <div className={styles.section}>
          <div className={styles.resultsHeader}>
            <div className={styles.pillTabs}>
              <Button size="sm" aria-pressed={included} variant={included ? 'primary' : 'secondary'}
                onClick={() => setIncluded(true)}>
                Included ({includedTracks.length}) • {formatDuration(totalDuration)}
              </Button>
              <Button size="sm" aria-pressed={!included} variant={included ? 'secondary' : 'primary'}
                onClick={() => setIncluded(false)}>
                Excluded / Removed ({excludedTracks.length})
              </Button>
            </div>
            <div className={styles.pillTabs}>
              <ColumnVisibilityChooser columns={PLAYLIST_COLUMNS} isVisible={columnVisibility.isVisible}
                onToggle={columnVisibility.toggle} onReset={columnVisibility.reset} />
              {visibleTracks.length > 0 && <Button size="sm" variant="ghost" onClick={() => move(visibleTracks)}>
                {included ? 'Exclude All' : 'Restore All'}
              </Button>}
            </div>
          </div>
          <div className={styles.tracksListContainer}>
            {visibleTracks.length === 0 ? (
              <div className={styles.emptyState}>
                {included ? 'No tracks match your current filters, or all matched tracks were excluded.' : 'No excluded tracks.'}
              </div>
            ) : (
              <table className={styles.tracksTable}>
                <thead>
                  <tr>
                    {columnVisibility.isVisible(PLAYLIST_COLUMNS[0]) && <th style={{ width: 36 }}>#</th>}
                    {columnVisibility.isVisible(PLAYLIST_COLUMNS[1]) && <th>Track Title & Artist</th>}
                    {columnVisibility.isVisible(PLAYLIST_COLUMNS[2]) && <th>Album</th>}
                    {columnVisibility.isVisible(PLAYLIST_COLUMNS[3]) && <th>Genre</th>}
                    {columnVisibility.isVisible(PLAYLIST_COLUMNS[4]) && <th style={{ width: 60, textAlign: 'right' }}>Duration</th>}
                    <th style={{ width: 80, textAlign: 'center' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleTracks.map((track, idx) => (
                    <tr key={track.id} className={styles.trackRow}>
                      {columnVisibility.isVisible(PLAYLIST_COLUMNS[0]) && <td style={{ color: 'var(--color-text-tertiary)' }}>{idx + 1}</td>}
                      {columnVisibility.isVisible(PLAYLIST_COLUMNS[1]) && <td>
                        <div className={styles.trackTitleCell} title={track.title}>
                          {track.title}
                        </div>
                        <div className={styles.trackSubText} title={track.artist}>
                          {track.artist}
                        </div>
                      </td>}
                      {columnVisibility.isVisible(PLAYLIST_COLUMNS[2]) && <td>
                        <div className={styles.trackSubText} title={track.album}>
                          {track.album}
                        </div>
                      </td>}
                      {columnVisibility.isVisible(PLAYLIST_COLUMNS[3]) && <td>
                        {track.genres && track.genres.length > 0 ? (
                          track.genres.slice(0, 2).map((g) => (
                            <span key={g} className={styles.genreBadge}>
                              {g}
                            </span>
                          ))
                        ) : (
                          <span className={styles.trackSubText}>-</span>
                        )}
                      </td>}
                      {columnVisibility.isVisible(PLAYLIST_COLUMNS[4]) && <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {formatDuration(track.durationSeconds)}
                      </td>}
                      <td style={{ textAlign: 'center' }}>
                        <Button type="button" size="sm" variant={included ? 'danger' : 'success'}
                          onClick={() => move([track])} icon={included ? <FaTrash size={10}/> : <FaUndo size={10}/>}
                          title={included ? 'Exclude this track from playlist' : 'Restore track back into playlist'}>
                          {included ? 'Remove' : 'Restore'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </DynamicFormDialog>
  )
}
