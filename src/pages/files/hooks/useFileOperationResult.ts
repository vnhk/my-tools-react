import {isAxiosError, type AxiosResponse} from 'axios'
import {reportClientLog} from '../../../diagnostics/clientLogs'
import {useNotification} from '../../../components/ui/Notification'

export function useFileOperationResult() {
    const {showNotification} = useNotification()
    return (action: string, requested: number, result: unknown, offset = 0, detail = '') => {
        const response = isAxiosError(result) ? result.response : result as AxiosResponse | undefined
        const confirmed = Number(response?.headers?.['x-completed-count'])
        const total = Number(response?.headers?.['x-requested-count'] ?? requested) + offset
        if (!Number.isInteger(confirmed)) {
            showNotification(`${action} — ${offset}/${total} confirmed. Refresh to verify the rest.`, 'error')
            return null
        }
        const completed = confirmed + offset
        const success = completed === total && response?.status === 200
        reportClientLog('files.operation', {action, completed, total, status: response?.status}, success ? 'DEBUG' : 'WARN')
        showNotification(`${action} ${completed}/${total}${detail}`, success ? 'success' : 'error')
        return completed
    }
}
