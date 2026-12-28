import { useNavigate } from 'react-router-dom'
import { EntityList } from '../../components/table/EntityList'
import { buildColumnsFromConfig } from '../../components/table/configColumns'
import { Button } from '../../components/ui/Button'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { projectsApi, type ProjectDto } from '../../api/projects'
import styles from './ProjectListPage.module.css'

export function ProjectListPage() {
  const navigate = useNavigate()
  const columns = buildColumnsFromConfig<ProjectDto>('Project', {
    name: { render: (row) => <span className={styles.nameLink}>{row.name}</span> },
    status: { render: (row) => <StatusBadge value={row.status} /> },
    priority: { render: (row) => <StatusBadge value={row.priority} /> },
  })

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <h2>Projects</h2>
        <Button variant="secondary" size="sm" onClick={() => navigate('/projects/all-tasks')}>
          All Tasks
        </Button>
      </div>
      <EntityList<ProjectDto> entity="Project" label="Projects" path="/project-management/projects"
        tableId="project-list" columns={columns} api={projectsApi} initial={{}} validateByMode
        onOpen={row => navigate('/projects/' + row.id)} />
    </div>
  )
}
