import type {AudioTrack} from './types'

export const trackKey = (track: AudioTrack) => track.metadataId || track.id

export function playlistCandidates(tracks: AudioTrack[], search: string, selectedGenres: string[]) {
  const query = search.trim().toLowerCase()
  const genres = selectedGenres.map(genre => genre.toLowerCase())
  return tracks.filter(track => {
    const fields = [track.title, track.artist, track.album, ...(track.artists ?? [])]
    if (query && !fields.some(value => value?.toLowerCase().includes(query))) return false
    if (!genres.length) return true
    return [track.genre, ...(track.genres ?? [])].some(value =>
      value && genres.some(genre => value.toLowerCase().includes(genre)))
  })
}

export function changeExclusions(previous: Set<string>, tracks: AudioTrack[], exclude: boolean) {
  const next = new Set(previous)
  for (const track of tracks) {
    if (exclude) next.add(trackKey(track))
    else next.delete(trackKey(track))
  }
  return next
}
