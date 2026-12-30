import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  FaImages,
  FaFolder,
  FaHeart,
  FaVideo,
  FaCloudUploadAlt,
  FaSyncAlt,
} from 'react-icons/fa'
import { photoFormats, reloadLibrary } from './api'
import { uploadBatch, type LibraryUploads, type UploadResult } from './uploads'
import { Button } from '../../components/ui/Button'
import { FilePickerButton } from '../../components/fields/FilePickerButton'
import { useNotification } from '../../components/ui/Notification'
import styles from './PhotoLibraryLayout.module.css'

export default function PhotoLibraryLayout() {
  const location = useLocation()
  const { showError } = useNotification()
  const [accept, setAccept] = useState('')
  const [progress, setProgress] = useState('')
  const [results, setResults] = useState<UploadResult[]>([])
  const [isReloading, setIsReloading] = useState(false)
  const uploading = useRef(false)
  const failures = results.filter(r => r.error).length
  const busy = !!progress || isReloading

  useEffect(() => {
    photoFormats().then(setAccept).catch(() => setAccept(''))
  }, [])

  const upload: LibraryUploads['upload'] = async (files, album) => {
    if (uploading.current || isReloading) {
      showError('Wait for the current operation to finish before adding more files.')
      return
    }
    uploading.current = true
    setResults([])
    try {
      const batch = await uploadBatch(files, album, setProgress)
      setResults(batch)
      if (batch.some(r => !r.error)) window.dispatchEvent(new CustomEvent('photos-updated'))
    } finally {
      uploading.current = false
      setProgress('')
    }
  }

  const handleReload = async () => {
    setIsReloading(true)
    try {
      await reloadLibrary()
      window.dispatchEvent(new CustomEvent('photos-updated'))
    } catch {
      showError('Could not reload the library.')
    } finally {
      setIsReloading(false)
    }
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <FaImages className={styles.brandIcon} />
          <h1 className={styles.brandTitle}>Photo Library</h1>
        </div>

        <nav className={styles.navTabs}>
          <NavLink
            to="/photos"
            end
            className={({ isActive }) =>
              `${styles.tab} ${isActive && location.pathname === '/photos' ? styles.tabActive : ''}`
            }
          >
            <FaImages />
            <span>Timeline</span>
          </NavLink>
          <NavLink
            to="/photos/albums"
            className={({ isActive }) =>
              `${styles.tab} ${isActive ? styles.tabActive : ''}`
            }
          >
            <FaFolder />
            <span>Albums</span>
          </NavLink>
          <NavLink
            to="/photos/favorites"
            className={({ isActive }) =>
              `${styles.tab} ${isActive ? styles.tabActive : ''}`
            }
          >
            <FaHeart />
            <span>Favorites</span>
          </NavLink>
          <NavLink
            to="/photos/videos"
            className={({ isActive }) =>
              `${styles.tab} ${isActive ? styles.tabActive : ''}`
            }
          >
            <FaVideo />
            <span>Videos</span>
          </NavLink>
        </nav>

        <div className={styles.actions}>
          <FilePickerButton multiple accept={accept} disabled={busy} onPick={files => upload(files)}
            title="Upload photos or videos">
            <FaCloudUploadAlt aria-hidden /> Upload
          </FilePickerButton>
          <Button onClick={handleReload} disabled={busy} aria-label="Reload library" title="Rescan and refresh photo storage">
            <FaSyncAlt className={isReloading ? 'spin' : ''} />
          </Button>
        </div>
      </header>

      {progress && <div role="status" className={styles.uploadingBar}>{progress}</div>}
      {!!results.length && (
        <div className={styles.uploadingBar}>
          <details open={failures > 0}>
            <summary role="status">
              {results.length - failures} of {results.length} indexed{failures ? ' · ' + failures + ' failed' : ''}
            </summary>
            <ul>{results.map((r, i) => (
              <li key={i} className={r.error ? styles.failed : undefined}>
                <strong>{r.name}</strong> · {r.error ?? 'Indexed'}
              </li>
            ))}</ul>
          </details>
          <Button variant="ghost" onClick={() => setResults([])}>Dismiss</Button>
        </div>
      )}

      <main className={styles.mainContent}>
        <Outlet context={{ accept, busy, upload } satisfies LibraryUploads} />
      </main>
    </div>
  )
}
