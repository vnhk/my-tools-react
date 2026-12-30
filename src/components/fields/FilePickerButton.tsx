import { useRef, useState, type ReactNode } from 'react'
import { Button } from '../ui/Button'
import { useNotification } from '../ui/Notification'

interface FilePickerProps {
  children: ReactNode
  folder?: boolean
  accept?: string
  multiple?: boolean
  disabled?: boolean
  title?: string
  onPick: (files: File[]) => void | Promise<void>
}

export function FilePickerButton({children, folder = false, onPick, accept, multiple, disabled, title}: FilePickerProps) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const {showError} = useNotification()
  const attributes = folder ? {multiple: true, webkitdirectory: ''}
    : accept !== undefined ? {accept, multiple} : {accept: 'image/*', capture: 'environment' as const}

  return <>
    <Button type="button" title={title} disabled={disabled || busy} onClick={() => input.current?.click()}>
      {busy ? 'Processing…' : children}
    </Button>
    <input type="file" hidden ref={input} {...attributes} onChange={async event => {
      const files = Array.from(event.target.files ?? [])
      event.target.value = ''
      if (!files.length) return
      setBusy(true)
      try { await onPick(files) }
      catch { showError('Failed to read the selected file') }
      finally { setBusy(false) }
    }} />
  </>
}

interface ImageScanProps {
  children: ReactNode
  onScan: (image: string, file: File) => Promise<void>
}

export function ImageScanButton({children, onScan}: ImageScanProps) {
  return <FilePickerButton onPick={async ([file]) => {
    const image = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject()
      reader.onerror = reader.onabort = () => reject(reader.error)
      reader.readAsDataURL(file)
    })
    await onScan(image, file)
  }}>{children}</FilePickerButton>
}
