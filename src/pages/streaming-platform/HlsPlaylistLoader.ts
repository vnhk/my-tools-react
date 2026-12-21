import Hls, { type LoaderCallbacks, type LoaderConfiguration, type PlaylistLoaderConstructor, type PlaylistLoaderContext } from 'hls.js'
import { reportClientError } from '../../diagnostics/clientLogs'

// A subtitle rendition must point to a playlist. A raw WebVTT file would
// otherwise be parsed as a playlist and can stop the entire stream.
function filterSubtitleRenditions(manifest: string) {
  const removedGroups = new Set<string>()
  const retainedGroups = new Set<string>()
  const lines = manifest.split(/\r?\n/).filter(line => {
    if (!line.startsWith('#EXT-X-MEDIA:') || !/[:,]TYPE=SUBTITLES(?:,|$)/.test(line)) return true
    const group = line.match(/[:,]GROUP-ID="([^"]+)"/)?.[1]
    const uri = line.match(/[:,]URI="([^"]+)"/)?.[1]
    if (!group) return true
    const path = uri?.split(/[?#]/, 1)[0]
    if (!path || !/\.vtt$/i.test(path)) {
      retainedGroups.add(group)
      return true
    }
    removedGroups.add(group)
    reportClientError('video.hls', {
      details: 'Skipped direct WebVTT subtitle URI', group, file: path.split('/').pop(),
    }, 'WARN')
    return false
  })
  if (!removedGroups.size) return manifest

  return lines.map(line => {
    if (!line.startsWith('#EXT-X-STREAM-INF:')) return line
    const group = line.match(/[:,]SUBTITLES="([^"]+)"/)?.[1]
    if (!group || !removedGroups.has(group) || retainedGroups.has(group)) return line
    return line.replace(':SUBTITLES="' + group + '",', ':').replace(',SUBTITLES="' + group + '"', '')
  }).join('\n')
}

const PlaylistLoader = Hls.DefaultConfig.loader as PlaylistLoaderConstructor

export class HlsPlaylistLoader extends PlaylistLoader {
  override load(context: PlaylistLoaderContext, config: LoaderConfiguration, callbacks: LoaderCallbacks<PlaylistLoaderContext>) {
    if (context.type !== 'manifest') return super.load(context, config, callbacks)
    super.load(context, config, {
      ...callbacks,
      onSuccess(response, stats, request, networkDetails) {
        if (typeof response.data === 'string' && response.data.includes('#EXT-X-MEDIA:')) {
          response.data = filterSubtitleRenditions(response.data)
        }
        callbacks.onSuccess(response, stats, request, networkDetails)
      },
    })
  }
}
