import { useNavigate } from 'react-router-dom'
import { EntityList } from '../../components/table/EntityList'
import { buildColumnsFromConfig } from '../../components/table/configColumns'
import { pocketsApi, type Pocket } from '../../api/pockets'
import styles from './PocketListPage.module.css'

const EXTRA_COLUMNS = [
  { key: 'pocketSize', header: 'Items', sortable: true },
  { key: 'creationDate', header: 'Created', sortable: true },
  { key: 'modificationDate', header: 'Modified', sortable: true },
]

export function PocketListPage() {
  const navigate = useNavigate()
  const columns = [
    ...buildColumnsFromConfig<Pocket>('Pocket', {
      name: { render: (row) => <span className={styles.nameLink}>{row.name}</span> },
    }),
    ...EXTRA_COLUMNS,
  ]

  return <div className={styles.page}>
    <h2>Pockets</h2>
    <EntityList<Pocket> tableId="pocket-list" entity="Pocket" label="Pockets" path="/pocket-app/pockets"
      api={pocketsApi} columns={columns} initial={{ name: '' }}
      onOpen={row => navigate('/pocket/' + encodeURIComponent(row.name))} />
  </div>
}
