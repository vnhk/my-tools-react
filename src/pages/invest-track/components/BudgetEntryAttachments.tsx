import { useCallback, useEffect, useState } from 'react'
import { LuDownload, LuExternalLink, LuTrash2 } from 'react-icons/lu'
import { budgetEntriesApi, type BudgetAttachmentLimits, type BudgetAttachmentSummary, type BudgetEntryAttachment } from '../../../api/investments'
import { Button } from '../../../components/ui/Button'
import { FileField } from '../../../components/fields/FileField'
import { useNotification } from '../../../components/ui/Notification'
import styles from './BudgetEntryAttachments.module.css'

interface Props {
  entryId?: string
  pendingFiles: File[]
  onPendingFilesChange: (files: File[]) => void
}

function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`
  if (bytes < 1_000_000) return `${(bytes / 1000).toFixed(0)} KB`
  return `${(bytes / 1_000_000).toFixed(1)} MB`
}

function isImageFile(file: File): boolean {
  return file.type.toLowerCase().startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|bmp|tif|tiff|heic|heif)$/i.test(file.name)
}

export function BudgetEntryAttachments({ entryId, pendingFiles, onPendingFilesChange }: Props) {
  const { showError } = useNotification()
  const [summary, setSummary] = useState<BudgetAttachmentSummary | null>(null)
  const [limits, setLimits] = useState<BudgetAttachmentLimits>({
    maximumEntrySizeBytes: 5_000_000,
    maximumAttachmentCount: 10,
  })
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileInputKey, setFileInputKey] = useState(0)
  const [busyAttachmentId, setBusyAttachmentId] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!entryId) {
      setSummary(null)
      return
    }
    try {
      const response = await budgetEntriesApi.getAttachments(entryId)
      setSummary(response.data)
    } catch {
      showError('Could not load attachments')
    }
  }, [entryId, showError])

  useEffect(() => {
    budgetEntriesApi.getAttachmentLimits().then(response => setLimits(response.data)).catch(() => {
      showError('Could not load attachment limits')
    })
    void refresh()
  }, [refresh, showError])

  const addSelectedFile = () => {
    if (!selectedFile) return
    const savedCount = summary?.attachments.length ?? 0
    const maximumCount = summary?.maximumAttachmentCount ?? limits.maximumAttachmentCount
    if (savedCount + pendingFiles.length >= maximumCount) {
      showError(`A budget entry can have no more than ${maximumCount} attachments`)
      return
    }
    const maximumBytes = summary?.maximumEntrySizeBytes ?? limits.maximumEntrySizeBytes
    const knownPendingBytes = pendingFiles
      .filter(file => !isImageFile(file))
      .reduce((total, file) => total + file.size, 0)
    if (!isImageFile(selectedFile) && (summary?.totalSizeBytes ?? 0) + knownPendingBytes + selectedFile.size > maximumBytes) {
      showError('Saved attachments and selected non-image files exceed the ' + formatBytes(maximumBytes) + ' limit per entry.')
      return
    }
    onPendingFilesChange([...pendingFiles, selectedFile])
    setSelectedFile(null)
    setFileInputKey(key => key + 1)
  }

  const removeSavedAttachment = async (attachment: BudgetEntryAttachment) => {
    if (!entryId) return
    setBusyAttachmentId(attachment.id)
    try {
      await budgetEntriesApi.deleteAttachment(entryId, attachment.id)
      await refresh()
    } catch {
      showError('Could not remove attachment')
    } finally {
      setBusyAttachmentId(null)
    }
  }

  const openAttachment = async (attachment: BudgetEntryAttachment, download: boolean) => {
    if (!entryId) return
    const openedWindow = download ? null : window.open('', '_blank')
    setBusyAttachmentId(attachment.id)
    try {
      const response = await budgetEntriesApi.getAttachmentContent(entryId, attachment.id)
      const url = URL.createObjectURL(response.data)
      if (download) {
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = attachment.fileName
        anchor.click()
      } else if (openedWindow) {
        openedWindow.location.href = url
      } else {
        window.open(url, '_blank')
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch {
      openedWindow?.close()
      showError('Could not open attachment')
    } finally {
      setBusyAttachmentId(null)
    }
  }

  const totalCount = (summary?.attachments.length ?? 0) + pendingFiles.length
  const totalBytes = summary?.totalSizeBytes ?? 0
  const pendingRawBytes = pendingFiles.reduce((total, file) => total + file.size, 0)

  return (
    <section className={styles.section}>
      <div className={styles.headingRow}>
        <h3 className={styles.title}>Attachments</h3>
        <span className={styles.usage}>
          {totalCount}/{summary?.maximumAttachmentCount ?? limits.maximumAttachmentCount} files
          {entryId && summary ? ` · ${formatBytes(totalBytes)} of ${formatBytes(summary.maximumEntrySizeBytes)}` : ` · ${formatBytes(limits.maximumEntrySizeBytes)} total per entry`}
        </span>
      </div>
      <p className={styles.hint}>
        Up to {limits.maximumAttachmentCount} files and {formatBytes(limits.maximumEntrySizeBytes)} total per entry. Images are compressed on the server before saving.
      </p>
      {pendingFiles.length > 0 && (
        <p className={styles.hint}>
          {formatBytes(totalBytes)} saved; {formatBytes(pendingRawBytes)} selected before image compression. The server checks the final combined size before saving.
        </p>
      )}

      <div className={styles.addRow}>
        <FileField
          key={fileInputKey}
          className={styles.fileField}
          label="Choose an image or file"
          value={selectedFile}
          onChange={setSelectedFile}
          showPreview={false}
        />
        <Button type="button" size="sm" onClick={addSelectedFile} disabled={!selectedFile}>
          Add file
        </Button>
      </div>

      {pendingFiles.length > 0 && (
        <ul className={styles.list}>
          {pendingFiles.map((file, index) => (
            <li className={styles.item} key={`${file.name}-${file.size}-${index}`}>
              <span className={styles.fileName}>{file.name}</span>
              <span className={styles.fileSize}>{formatBytes(file.size)} · Pending</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Remove ${file.name}`}
                onClick={() => onPendingFilesChange(pendingFiles.filter((_, fileIndex) => fileIndex !== index))}
              >
                <LuTrash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {entryId && !summary && <p className={styles.hint}>Loading saved attachments…</p>}
      {summary?.attachments.length === 0 && pendingFiles.length === 0 && (
        <p className={styles.empty}>No attachments added.</p>
      )}
      {summary && summary.attachments.length > 0 && (
        <ul className={styles.list}>
          {summary.attachments.map(attachment => (
            <li className={styles.item} key={attachment.id}>
              <span className={styles.fileName}>{attachment.fileName}</span>
              <span className={styles.fileSize}>{formatBytes(attachment.fileSize)}</span>
              <div className={styles.actions}>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`View ${attachment.fileName}`}
                  title="View"
                  disabled={busyAttachmentId === attachment.id}
                  onClick={() => void openAttachment(attachment, false)}
                >
                  <LuExternalLink />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Download ${attachment.fileName}`}
                  title="Download"
                  disabled={busyAttachmentId === attachment.id}
                  onClick={() => void openAttachment(attachment, true)}
                >
                  <LuDownload />
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  aria-label={`Remove ${attachment.fileName}`}
                  title="Remove"
                  disabled={busyAttachmentId === attachment.id}
                  onClick={() => void removeSavedAttachment(attachment)}
                >
                  <LuTrash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
