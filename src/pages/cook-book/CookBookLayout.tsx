import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { FaChartLine, FaDumbbell, FaHeartbeat, FaHome, FaLeaf, FaThLarge } from 'react-icons/fa'
import { FitnessProvider } from './fitness/FitnessProvider'
import { useFitness } from './fitness/useFitness'
import { sections, currentSection } from './fitness/navigation'
import s from './fitness/fitness.module.css'
const icons = [FaThLarge, FaLeaf, FaDumbbell, FaHeartbeat, FaChartLine]
export function HealthNav() {
  const { pathname } = useLocation()
  const index = currentSection(pathname)
  const links = sections[index]?.links || []
  const { data } = useFitness()
  const live = !!data.draft && pathname.endsWith('/workouts')
  return (
    <header className={s.header}>
      <div className={s.top}>
        <Link className={s.brand} to="/home">
          <FaHome /> Body &amp; Health
        </Link>
        {data.draft && !live && (
          <Link className={s.resume} to="/cook-book/workouts">
            Resume workout
          </Link>
        )}
      </div>
      <nav className={s.nav} aria-label="Body & Health">
        {sections.map(({ name, links }, i) => {
          const Icon = icons[i]
          return (
            <Link key={name} to={'/cook-book/' + links[0][0]} aria-current={index === i ? 'true' : undefined}>
              <Icon />
              {name}
            </Link>
          )
        })}
      </nav>
      {links.length > 1 && !live && (
        <nav className={s.subnav} aria-label={sections[index].name}>
          {links.map(([route, label]) => (
            <NavLink key={route} to={'/cook-book/' + route}>
              {label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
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
