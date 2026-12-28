import {useEffect, useReducer, useState} from 'react'
import type {ValuationApi, WalletAutoSnapshotPreview, walletsApi} from '../../../api/investments'
import {useNotification} from '../../../components/ui/Notification'

type Details<T, S> = Pick<ValuationApi<T, S>, 'getById' | 'getMetrics' | 'getSnapshots'> & {
    getAutoSnapshotPreview?: typeof walletsApi.getAutoSnapshotPreview
}

// The detail views remount when the owner changes. A refresh also supersedes pending requests.
export function useValuation<T, S>(id: string, api: Details<T, S>) {
    const {showError} = useNotification()
    const [item, setItem] = useState<T | null>(null)
    const [metrics, setMetrics] = useState<Record<string, unknown>>({})
    const [snapshots, setSnapshots] = useState<S[]>([])
    const [preview, setPreview] = useState<WalletAutoSnapshotPreview | null>(null)
    const [loading, setLoading] = useState(true)
    const [version, reload] = useReducer(n => n + 1, 0)

    useEffect(() => {
        let active = true
        setLoading(true)
        api.getById(id)
            .then(({data}) => { if (active) setItem(data) })
            .catch(() => { if (active) showError('Failed to load details') })
        api.getMetrics(id)
            .then(({data}) => { if (active) setMetrics(data ?? {}) })
            .catch(() => { if (active) setMetrics({}) })
        api.getAutoSnapshotPreview?.(id)
            .then(({data}) => { if (active) setPreview(data || null) })
            .catch(() => { if (active) setPreview(null) })
        api.getSnapshots(id)
            .then(({data}) => { if (active) setSnapshots(data ?? []) })
            .catch(() => { if (active) showError('Failed to load valuation history') })
            .finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [api, id, version, showError])

    return {item, metrics, preview, history: {id, snapshots, loading, reload}}
}
