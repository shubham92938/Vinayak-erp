import { useCallback, useEffect, useMemo, useState } from 'react'
import { getPurchaseOrders as getLocalPurchaseOrders } from '../../../core/purchaseOrderStore'
import { useFirmContext } from '../../../context/hooks'
import {
  cancelPurchaseOrderRemote,
  confirmPurchaseOrderRemote,
  listPurchaseOrdersRemote,
  receivePurchaseOrderRemote,
} from '../services/purchaseOrderApiService'

export default function usePurchaseOrders(filters = {}) {
  const { currentFirmId } = useFirmContext()
  const [snapshot, setSnapshot] = useState(() => currentFirmId ? [] : getLocalPurchaseOrders(filters))
  const [loading, setLoading] = useState(Boolean(currentFirmId))
  const [error, setError] = useState(null)
  const [version, setVersion] = useState(0)

  const refresh = useCallback(async () => {
    if (!currentFirmId) {
      const localOrders = getLocalPurchaseOrders(filters)
      setSnapshot(localOrders)
      setLoading(false)
      setError(null)
      return localOrders
    }

    setLoading(true)
    try {
      const orders = await listPurchaseOrdersRemote(currentFirmId)
      setSnapshot(orders)
      setError(null)
      return orders
    } catch (cause) {
      setSnapshot([])
      setError(cause)
      return []
    } finally {
      setLoading(false)
    }
  }, [currentFirmId, filters])

  useEffect(() => {
    // Synchronize the purchase-order list with the active firm/API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh()
  }, [refresh, version])

  const orders = useMemo(() => {
    const query = String(filters.search ?? '').trim().toLowerCase()
    return snapshot.filter((order) => {
      if (query && !`${order.number} ${order.vendorName} ${order.notes ?? ''}`.toLowerCase().includes(query)) return false
      if (filters.status && filters.status !== 'all' && order.status !== filters.status) return false
      return true
    })
  }, [filters, snapshot])

  const updateRemoteOrder = useCallback((orderId, operation) => {
    if (!currentFirmId) return null
    return operation(currentFirmId, orderId).then((updated) => {
      setSnapshot((current) => current.map((order) => order.id === orderId ? updated : order))
      return updated
    })
  }, [currentFirmId])

  const confirm = useCallback((orderId) => updateRemoteOrder(orderId, confirmPurchaseOrderRemote), [updateRemoteOrder])
  const cancel = useCallback((orderId) => updateRemoteOrder(orderId, cancelPurchaseOrderRemote), [updateRemoteOrder])
  const receive = useCallback((orderId, items, notes = '') => {
    if (!currentFirmId) return null
    return receivePurchaseOrderRemote(currentFirmId, orderId, items, notes).then((updated) => {
      setSnapshot((current) => current.map((order) => order.id === orderId ? updated : order))
      return updated
    })
  }, [currentFirmId])

  return {
    orders,
    allOrders: snapshot,
    loading,
    error,
    refresh: () => setVersion((value) => value + 1),
    confirm,
    cancel,
    receive,
  }
}
