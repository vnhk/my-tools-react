import { useEffect, useRef, useState } from 'react'
import { Button } from './Button'
import styles from './RichTextEditor.module.css'

interface RichTextEditorProps {
  value?: string
  onChange?: (html: string) => void
  readOnly?: boolean
  height?: string
  placeholder?: string
}

interface Delta {
  ops: { attributes?: { color?: string } }[]
}

interface Editor {
  root: HTMLElement
  enable: (enabled: boolean) => void
  on: (event: 'text-change', handler: () => void) => void
  off: (event: 'text-change', handler: () => void) => void
  clipboard: {
    dangerouslyPasteHTML: (html: string, source: 'silent') => void
    addMatcher: (type: number, matcher: (node: Node, delta: Delta) => Delta) => void
  }
}

type QuillConstructor = new (node: Element, options: { theme: string; placeholder?: string }) => Editor
declare global {
  interface Window { Quill?: QuillConstructor }
}

let loading: Promise<QuillConstructor> | undefined

function loadQuill() {
  if (window.Quill) return Promise.resolve(window.Quill)
  if (loading) return loading
  const base = 'https://cdn.jsdelivr.net/npm/quill@2.0.2/dist/quill'
  loading = new Promise<QuillConstructor>((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = base + '.snow.css'
    document.head.appendChild(link)
    const script = document.createElement('script')
    script.src = base + '.js'
    const fail = () => {
      link.remove()
      script.remove()
      loading = undefined
      reject(new Error('Failed to load the text editor'))
    }
    script.onerror = fail
    script.onload = () => window.Quill ? resolve(window.Quill) : fail()
    document.body.appendChild(script)
  })
  return loading
}

const black = new Set(['#000000', '#000', 'black', 'rgb(0,0,0)', 'rgba(0,0,0,1)'])

export function RichTextEditor({ value = '', onChange, readOnly = false, height = '300px', placeholder }: RichTextEditorProps) {
  const host = useRef<HTMLDivElement>(null)
  const editor = useRef<Editor | null>(null)
  const [viewMode, setViewMode] = useState(false)
  const [failed, setFailed] = useState(false)
  const latest = useRef({value, onChange, disabled: readOnly || viewMode})
  latest.current = {value, onChange, disabled: readOnly || viewMode}

  useEffect(() => {
    const container = host.current
    if (!container) return
    let disposed = false
    const emit = () => {
      if (editor.current) latest.current.onChange?.(editor.current.root.innerHTML)
    }
    loadQuill().then(Quill => {
      if (disposed) return
      const node = document.createElement('div')
      container.appendChild(node)
      const quill = new Quill(node, { theme: 'snow', placeholder })
      editor.current = quill
      quill.clipboard.addMatcher(Node.ELEMENT_NODE, (_, delta) => {
        for (const {attributes} of delta.ops) {
          if (attributes?.color && black.has(attributes.color.toLowerCase().replace(/\s/g, ''))) delete attributes.color
        }
        return delta
      })
      if (latest.current.value) quill.clipboard.dangerouslyPasteHTML(latest.current.value, 'silent')
      quill.enable(!latest.current.disabled)
      quill.on('text-change', emit)
    }).catch(() => { if (!disposed) setFailed(true) })

    return () => {
      disposed = true
      editor.current?.off('text-change', emit)
      editor.current = null
      container.replaceChildren()
    }
  }, [placeholder])

  useEffect(() => { editor.current?.enable(!readOnly && !viewMode) }, [viewMode, readOnly])

  useEffect(() => {
    const quill = editor.current
    if (quill && quill.root.innerHTML !== value) quill.clipboard.dangerouslyPasteHTML(value, 'silent')
  }, [value])

  if (failed) return <p role="alert">Failed to load the text editor. Please reopen it to retry.</p>
  return (
    <div className={styles.wrapper}>
      {!readOnly && (
        <Button size="sm" className={styles.toggleBtn} onClick={() => setViewMode(v => !v)} type="button">
          {viewMode ? 'Switch to Edit Mode' : 'Switch to View Mode'}
        </Button>
      )}
      <div ref={host} className={styles.editor} style={{ height }} />
    </div>
  )
}
