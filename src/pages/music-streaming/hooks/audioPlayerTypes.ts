import type {AudioAlbum, AudioTrack, AudioLibrarySummary, AudioPlaylist} from '../types'
import type {VisualizerMode} from '../AudioVisualizer'

export interface AudioPlayerContextType {
  currentTrack: AudioTrack | null
  currentAlbum: AudioAlbum | null
  queue: AudioTrack[]
  queueIndex: number
  isPlaying: boolean
  isCrossfading: boolean
  currentTime: number
  duration: number
  volume: number
  isMuted: boolean
  repeatMode: 'off' | 'all' | 'one'
  isShuffle: boolean
  isMixerEnabled: boolean
  isTv: boolean
  isTvViewOpen: boolean
  setIsTvViewOpen: (open: boolean) => void
  toggleTvView: () => void
  visualizerMode: VisualizerMode
  setVisualizerMode: (mode: VisualizerMode) => void
  librarySummary: AudioLibrarySummary | null
  playlists: AudioPlaylist[]
  isLibraryLoading: boolean
  libraryLoaded: boolean
  loadLibrary: (force?: boolean) => Promise<void>
  getAlbumById: (albumId: string) => AudioAlbum | undefined
  playTrack: (track: AudioTrack, album: AudioAlbum | null, fullQueue?: AudioTrack[]) => void
  togglePlayPause: () => void
  nextTrack: () => void
  prevTrack: () => void
  seekTo: (seconds: number) => void
  setVolume: (vol: number) => void
  toggleMute: () => void
  toggleRepeatMode: () => void
  toggleShuffle: () => void
  toggleMixer: () => void
  addToQueue: (track: AudioTrack) => void
  removeFromQueue: (index: number) => void
  clearQueue: () => void
  getAnalyser: () => AnalyserNode | null
}

export interface DeckNode {
  id: 'A' | 'B'
  audio: HTMLAudioElement
  source: MediaElementAudioSourceNode | null
  filter: BiquadFilterNode | null
  gain: GainNode | null
}

