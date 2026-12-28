import { ebookApi } from '../../api/ebook'
import { NamedItemList } from '../../components/table/NamedItemList'
import styles from './EbooksPage.module.css'

export function EbooksPage() {
  return <div className={styles.page}>
    <NamedItemList tableId="ebooks" list={ebookApi.listEbooks} remove={ebookApi.deleteEbook}
      columns={[{ key: 'ebookName', header: 'Ebook Name', sortable: true }]}
      create={ebookApi.createEbook} success="Ebook added"
      failure="Failed to add ebook — make sure the file exists in the configured folder"
      dialog={{
        title: 'Add Ebook', label: 'Ebook Name (filename)', confirmLabel: 'Add',
        requiredMessage: 'Ebook name is required',
        children: <p className={styles.hint}>
          The file must exist in the configured ebook storage folder on the server.
          Supported formats: .epub, .pdf, .vtt, .srt
        </p>,
      }} />
  </div>
}
