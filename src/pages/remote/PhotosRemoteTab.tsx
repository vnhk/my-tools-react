import {useEffect, useState} from 'react'
import {Button} from '../../components/ui/Button'
import {TextField} from '../../components/fields/TextField'
import {fetchAlbums, fetchPhotos} from '../photo-library/api'
import {PhotoThumbnailImage} from '../photo-library/PhotoThumbnailImage'
import type {PhotoAlbum, PhotoItem} from '../photo-library/types'
import styles from './PhotosRemoteTab.module.css'

interface Props {
    connected: boolean
    send: (action: string, data?: {url?: string}) => void
}

export function PhotosRemoteTab({connected, send}: Props) {
    const [albums, setAlbums] = useState<PhotoAlbum[]>([])
    const [photos, setPhotos] = useState<PhotoItem[]>([])
    const [albumId, setAlbumId] = useState('')
    const [choosingAlbum, setChoosingAlbum] = useState(true)
    const [visibleCount, setVisibleCount] = useState(12)
    const [query, setQuery] = useState('')
    const [albumError, setAlbumError] = useState(false)
    const [photoError, setPhotoError] = useState(false)
    const [loading, setLoading] = useState(false)
    const [revision, setRevision] = useState(0)

    useEffect(() => {
        if (!choosingAlbum) return
        let active = true
        setAlbumError(false)
        fetchAlbums().then(({data}) => {
            if (active) setAlbums([...data].sort((a, b) => a.name.localeCompare(b.name)))
        }).catch(() => { if (active) setAlbumError(true) })
        return () => { active = false }
    }, [choosingAlbum, revision])

    useEffect(() => {
        if (choosingAlbum) return
        let active = true
        setPhotos([])
        setLoading(true)
        setPhotoError(false)
        fetchPhotos({albumId: albumId || undefined}).then(({data}) => {
            if (active) setPhotos(data)
        }).catch(() => { if (active) setPhotoError(true) })
            .finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [albumId, choosingAlbum, revision])

    const path = albumId ? '/photos/albums/' + encodeURIComponent(albumId) : '/photos'
    const albumName = albums.find(album => album.id === albumId)?.name ?? 'All photos'
    const matchingPhotos = photos.filter(photo => photo.filename.toLowerCase().includes(query.toLowerCase()))
    const chooseAlbum = (id: string) => {
        setAlbumId(id)
        setQuery('')
        setVisibleCount(12)
        setChoosingAlbum(false)
        if (connected) send('NAVIGATE', {url: id ? '/photos/albums/' + encodeURIComponent(id) : '/photos'})
    }

    return <section className={styles.panel}>
        {choosingAlbum ? <>
            <div className={styles.heading}><h2>Choose an album</h2>
                <Button size="sm" onClick={() => setRevision(r => r + 1)}>Refresh</Button></div>
            {albumError && <p role="alert">Could not load albums. Try Refresh.</p>}
            <div className={styles.albums}>
                <Button onClick={() => chooseAlbum('')}>All photos</Button>
                {albums.map(album => <Button key={album.id} onClick={() => chooseAlbum(album.id)}>
                    <span>{album.name}</span><small>{album.photoCount} items</small>
                </Button>)}
            </div>
        </> : <>
            <div className={styles.heading}><h2>{albumName}</h2>
                <Button size="sm" onClick={() => setChoosingAlbum(true)}>Change album</Button></div>
            <div className={styles.navigation}>
                <Button disabled={!connected} onClick={() => send('PHOTO_PREVIOUS')}>Previous</Button>
                <Button disabled={!connected} onClick={() => send('PHOTO_SLIDESHOW')}>Slideshow</Button>
                <Button disabled={!connected} onClick={() => send('PHOTO_NEXT')}>Next</Button>
            </div>
            <Button disabled={!connected || !photos.length || loading} variant="primary" onClick={() =>
                send('NAVIGATE', {url: path + '?photo=' + encodeURIComponent(photos[0].id)})}>Open album on TV</Button>
            <details className={styles.more}><summary>More controls</summary>
                <div className={styles.extra}>
                    {[['PHOTO_VIDEO_TOGGLE', 'Play / pause video'], ['PHOTO_CLOSE', 'Close preview'],
                        ['PHOTO_ZOOM_IN', 'Zoom in'], ['PHOTO_ZOOM_OUT', 'Zoom out'], ['PHOTO_ROTATE', 'Rotate']].map(([action, label]) =>
                        <Button key={action} disabled={!connected} onClick={() => send(action)}>{label}</Button>)}
                </div>
            </details>
            <TextField label="Find a photo" placeholder="Filename" value={query} onChange={e => {
                setQuery(e.target.value); setVisibleCount(12)
            }}/>
            {photoError && <div role="alert">Could not load photos. <Button onClick={() => setRevision(r => r + 1)}>Retry</Button></div>}
            {loading ? <p>Loading photos…</p> : <div className={styles.photos}>
                {matchingPhotos.slice(0, visibleCount).map(photo => <Button className={styles.photo} key={photo.id}
                    disabled={!connected} onClick={() => send('NAVIGATE', {url: path + '?photo=' + encodeURIComponent(photo.id)})}>
                    <PhotoThumbnailImage id={photo.id} loading="lazy" alt=""/>
                    <span>{photo.filename}</span>
                </Button>)}
            </div>}
            {!loading && !photoError && !matchingPhotos.length && <p>No photos found.</p>}
            {visibleCount < matchingPhotos.length && <Button onClick={() => setVisibleCount(count => count + 12)}>Show more photos</Button>}
        </>}
    </section>
}
