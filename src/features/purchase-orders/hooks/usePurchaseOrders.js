import { useCallback, useMemo } from 'react'
import { useFirmContext } from '../../../context/hooks'
import { loadResource } from '../../../core/firmResources'
import useFirmQuery from '../../../hooks/useFirmQuery'
import {
  cancelPurchaseOrderRemote,
  confirmPurchaseOrderRemote,
  listPurchaseOrdersRemote,
  receivePurchaseOrderRemote,
} from '../services/purchaseOrderApiService'

export default function usePurchaseOrders(filters = {}) {
  const { currentFirmId } = useFirmContext()
  const fetchOrders = useCallback((firmId) => listPurchaseOrdersRemote(firmId, filters), [filters])
  const { data: snapshot = [], loading, error, refresh, setData } = useFirmQuery(fetchOrders, [filters], { initialData: [] })

  const orders = useMemo(() => {
    const query = String(filters.search ?? '').trim().toLowerCase()
    return snapshot.filter((order) => {
      if (query && !`${order.number} ${order.vendorName} ${order.notes ?? ''}`.toLowerCase().includes(query)) return false
      if (filters.status && filters.status !== 'all' && order.status !== filters.status) return false
      return true
    })
  }, [filters, snapshot])

  const updateOrder = useCallback((orderId, action) => {
    if (!currentFirmId) return null
    return action(currentFirmId, orderId).then((updated) => {
      setData((current) => current.map((order) => order.id === orderId ? updated : order))
      return updated
    })
  }, [currentFirmId, setData])

  const confirm = useCallback((orderId) => updateOrder(orderId, confirmPurchaseOrderRemote), [updateOrder])
  const cancel = useCallback((orderId) => updateOrder(orderId, cancelPurchaseOrderRemote), [updateOrder])
  const receive = useCallback((orderId, items, notes = '') => {
    if (!currentFirmId) return null
    return receivePurchaseOrderRemote(currentFirmId, orderId, items, notes).then((updated) => {
      setData((current) => current.map((order) => order.id === orderId ? updated : order))
      void loadResource('products', { force: true }).catch(() => undefined)
      return updated
    })
  }, [currentFirmId, setData])

  return { orders, allOrders: snapshot, loading, error, refresh, confirm, cancel, receive }
}
