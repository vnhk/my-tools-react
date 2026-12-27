import {OfflineWorkout} from '../pages/cook-book/fitness/OfflineWorkout'
import {Navigate, Outlet} from 'react-router-dom'
import {Button} from '../components/ui/Button'
import styles from './RequireAuth.module.css'
import {useAuth} from './AuthContext'

export function RequireAuth() {
    const {user, loading, connectionError, retryConnection} = useAuth()

    if (loading)
        return null

    if (connectionError && !user) {
        if (!navigator.onLine && location.pathname === '/cook-book/workouts') return <OfflineWorkout/>
        return (
            <div className={styles.connectionError} role="alert">
                <h1>Cannot connect to the server</h1>
                <p>Your login token has been kept. Check your connection and resolve any browser certificate warning, then retry.</p>
                <Button variant="primary" onClick={retryConnection}>Retry</Button>
            </div>
        )
    }

    if (localStorage.getItem('isTv') === 'true') {
        return user ? <Outlet/> : <Navigate to="/login-tv" replace/>
    }


    return user ? <Outlet/> : <Navigate to="/login" replace/>
}
