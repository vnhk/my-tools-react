import {isAxiosError} from 'axios'
import {FileField} from '../../../components/fields/FileField'
import {FilePickerButton} from '../../../components/fields/FilePickerButton'
import {useFileOperationResult} from '../hooks/useFileOperationResult'
import client from '../../../api/client'
import {reportClientError} from '../../../diagnostics/clientLogs'
import {Button} from '../../../components/ui/Button'
import {DynamicFormDialog} from '../../../components/ui/DynamicFormDialog'
import {useNotification} from '../../../components/ui/Notification'
import styles from '../FilesPage.module.css'
import {useState} from 'react'
import {TextArea} from '../../../components/fields/TextArea'
import {Checkbox} from '../../../components/fields/Checkbox'
import {TrashConflictModal, type TrashConflictData} from '../TrashConflictModal'

export function UploadDialog({currentPath, onClose, onUploaded}: {
    currentPath: string
    onClose: () => void
    onUploaded: () => void
}) {
    const reportResult = useFileOperationResult()
    const [folderUploaded, setFolderUploaded] = useState(0)
    const {showNotification} = useNotification()
    const [tab, setTab] = useState<'file' | 'folder'>('file')
    const [file, setFile] = useState<File | null>(null)
    const [folderFiles, setFolderFiles] = useState<File[]>([])
    const [description, setDescription] = useState('')
    const [extract, setExtract] = useState(false)
    const [busy, setBusy] = useState(false)
    const [trashConflictData, setTrashConflictData] = useState<TrashConflictData | null>(null)
    const uploaded = tab === 'folder' ? folderUploaded : 0
    const isZip = file?.name.toLowerCase().endsWith('.zip') ?? false

    const doUpload = async (overwriteTrash: boolean = false) => {
        const files = tab === 'file' ? (file ? [file] : []) : folderFiles
        if (files.length === 0) {
            showNotification('Please select a file', 'error');
            return
        }
        setBusy(true)
        try {
            const fd = new FormData()
            files.slice(uploaded).forEach((f) => fd.append('files', f))
            const response = await client.post('/files/upload', fd, {
                params: {
                    path: currentPath,
                    description,
                    extract: tab === 'file' && extract,
                    overwriteTrash,
                },
            })
            reportResult('Uploaded', files.length - uploaded, response, uploaded)
            setTrashConflictData(null)
            onUploaded()
            onClose()
        } catch (e) {
            const response = isAxiosError<TrashConflictData>(e) ? e.response : undefined
            reportClientError('files.upload', {
                path: currentPath,
                files: files.map(f => ({name: f.name, size: f.size, type: f.type})),
                status: response?.status,
                code: isAxiosError(e) ? e.code : undefined,
                message: e instanceof Error ? e.message : undefined,
                response: response?.data,
            }, response?.status && response.status < 500 ? 'WARN' : 'ERROR')
            const completed = reportResult('Uploaded', files.length - uploaded, e, uploaded)
            if (tab === 'folder' && completed && completed > uploaded) {
                setFolderUploaded(completed)
                onUploaded()
            }
            if (response?.status === 409 && response?.data?.conflict) {
                setTrashConflictData(response.data)
            }
        } finally {
            setBusy(false)
        }
    }

    return (

        <DynamicFormDialog open title="Upload" onClose={onClose} width="min(95vw, 520px)"
                footer={
                    <>
                        <Button variant="ghost" onClick={onClose}>Cancel</Button>
                        <Button variant="primary" onClick={() => doUpload(false)} disabled={busy}>Upload</Button>
                    </>
                }
        >
            <div className={styles.uploadTabs}>
                {(['file', 'folder'] as const).map(mode => (
                    <Button key={mode} variant={mode === tab ? 'primary' : 'secondary'}
                        aria-pressed={mode === tab} onClick={() => setTab(mode)}>
                        {mode === 'file' ? 'File' : 'Folder'}
                    </Button>
                ))}
            </div>
            {tab === 'file' ? <>
                <FileField value={file} placeholder="Click or drag a file here"
                    onChange={next => { setFile(next); setExtract(false) }} />
                {isZip && <Checkbox label="Extract ZIP contents" checked={extract}
                    onChange={event => setExtract(event.target.checked)} />}
            </> : (
                <FilePickerButton folder onPick={files => { setFolderFiles(files); setFolderUploaded(0) }}>
                    {folderFiles.length ? folderFiles.length + ' file(s) selected' : 'Click to select a folder'}
                </FilePickerButton>
            )}
            <TextArea label="Description (optional)" value={description}
                onChange={event => setDescription(event.target.value)} rows={2} />

            {trashConflictData && (
                <TrashConflictModal
                    data={trashConflictData}
                    onCancel={() => setTrashConflictData(null)}
                    onContinue={() => doUpload(true)}
                />
            )}
        </DynamicFormDialog>
    )
}
