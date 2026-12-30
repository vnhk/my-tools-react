import { ButtonLink } from '../../components/ui/Button'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { FaChartLine, FaDumbbell, FaHeartbeat, FaHome, FaLeaf, FaThLarge } from 'react-icons/fa'
import { TabNav } from '../../components/layout/TabNav'
import { FitnessProvider } from './fitness/FitnessProvider'
import { useFitness } from './fitness/useFitness'
import { sections, currentSection } from './fitness/navigation'
import s from './fitness/fitness.module.css'

const icons = [FaThLarge, FaLeaf, FaDumbbell, FaHeartbeat, FaChartLine]
export function HealthNav() {
  const { pathname } = useLocation()
  const index = currentSection(pathname)
  const group = sections[index]
  const { data, status } = useFitness()
  const live = !!data.draft && pathname.endsWith('/workouts')
  const showStatus = pathname.endsWith('/workouts') || pathname.endsWith('/exercises')
  return (
    <>
      <div className={s.brandRow}>
        <Link className={s.brand} to="/home" title="Back to My Tools">
          <FaHome aria-hidden /> Body &amp; Health
        </Link>
        {showStatus && (status === 'Synced' || status === 'Pending sync') && (
          <small className={s.sync} role="status">
            {status}
          </small>
        )}
        {data.draft && !live && (
          <ButtonLink className={s.resume} to="/cook-book/workouts">
            Resume workout
          </ButtonLink>
        )}
      </div>
      <TabNav
        label="Body & Health"
        className={s.primaryNav}
        tabs={sections.map(({ name, links }, i) => ({
          label: name,
          path: '/cook-book/' + links[0][0],
          icon: icons[i],
          active: index === i,
        }))}
      />
      {group?.links.length > 1 && !live && (
        <TabNav
          label={group.name}
          className={s.sectionNav}
          tabs={group.links.map(([route, label]) => ({
            path: '/cook-book/' + route,
            label,
            active: pathname.split('/')[2] === route,
          }))}
        />
      )}
    </>
  )
}
export function CookBookLayout() {
  return (
    <div className={s.module} data-body-health="">
      <FitnessProvider>
        <HealthNav />
        <Outlet />
      </FitnessProvider>
    </div>
  )
}
