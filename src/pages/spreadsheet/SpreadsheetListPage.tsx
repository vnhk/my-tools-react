import { useNavigate } from 'react-router-dom'
import { spreadsheetApi } from '../../api/spreadsheet'
import { NamedItemList } from '../../components/table/NamedItemList'
import styles from './SpreadsheetListPage.module.css'

export function SpreadsheetListPage() {
  const navigate = useNavigate()
  return <div className={styles.page}>
    <NamedItemList tableId="spreadsheets" list={spreadsheetApi.list} remove={spreadsheetApi.delete}
      columns={[{ key: 'name', header: 'Name', sortable: true }, { key: 'description', header: 'Description' }]}
      create={spreadsheetApi.create} success="Spreadsheet created" failure="Failed to create spreadsheet"
      onOpen={sheet => navigate('/spreadsheet/' + sheet.id)}
      dialog={{ title: 'New Spreadsheet', extraLabel: 'Description (optional)' }} />
  </div>
}
