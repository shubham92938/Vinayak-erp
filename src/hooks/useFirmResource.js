import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { useFirmContext } from '../context/hooks'
import {
  getResourceEntry,
  loadResource,
  subscribeResources,
} from '../core/firmResources'

export default function useFirmResource(name, { enabled = true } = {}) {
  const { currentFirmId } = useFirmContext()
  const entry = useSyncExternalStore(
    subscribeResources,
    () => getResourceEntry(name),
    () => getResourceEntry(name),
  )

  useEffect(() => {
    if (enabled && currentFirmId && entry.status === 'idle') {
      loadResource(name).catch(() => undefined)
    }
  }, [currentFirmId, enabled, entry.status, name])

  const refresh = useCallback(() => loadResource(name, { force: true }), [name])

  return {
    items: entry.items,
    loading: entry.status === 'loading' || (enabled && Boolean(currentFirmId) && entry.status === 'idle'),
    refreshing: entry.status === 'refreshing',
    error: entry.status === 'error' ? entry.error : null,
    refresh,
  }
}
