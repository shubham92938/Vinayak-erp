import { useCallback, useEffect, useMemo, useState } from 'react'
import { getSalesOrders as getLocalSalesOrders } from '../../../core/salesOrdersStore'
import { useFirmContext } from '../../../context/hooks'
import { normalizeFarmerType } from '../../../core/farmerSubsidy'
import {
  cancelSalesOrderRemote,
  confirmSalesOrderRemote,
  fulfillSalesOrderRemote,
  listSalesOrdersRemote,
} from '../services/salesOrderApiService'

export default function useSalesOrders(filters = {}) {
  const { currentFirmId } = useFirmContext()
  const [snapshot, setSnapshot] = useState(() => currentFirmId ? [] : getLocalSalesOrders(filters))
  const [loading, setLoading] = useState(Boolean(currentFirmId))
  const [error, setError] = useState(null)
  const [version, setVersion] = useState(0)

  const refresh = useCallback(async () => {
    if (!currentFirmId) {
      const localOrders = getLocalSalesOrders(filters)
      setSnapshot(localOrders)
      setLoading(false)
      setError(null)
      return localOrders
    }

    setLoading(true)
    try {
      const orders = await listSalesOrdersRemote(currentFirmId)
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
    // Synchronize sales orders with the active firm/API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh()
  }, [refresh, version])

  const orders = useMemo(() => {
    const query = String(filters.search ?? '').trim().toLowerCase()
    return snapshot.filter((order) => {
      if (query && !`${order.number} ${order.customerName} ${order.notes ?? ''}`.toLowerCase().includes(query)) return false
      if (filters.paymentMode && filters.paymentMode !== 'all' && order.paymentMode !== filters.paymentMode) return false
      if (filters.saleType && filters.saleType !== 'all' && order.saleType !== filters.saleType) return false
      if (filters.buyerType && filters.buyerType !== 'all') {
        const farmerType = normalizeFarmerType(order.farmerType ?? order.buyerType ?? order.customerSnapshot?.customerType)
        if (farmerType !== filters.buyerType) return false
      }
      if (filters.fromDate && String(order.orderDate).slice(0, 10) < filters.fromDate) return false
      if (filters.toDate && String(order.orderDate).slice(0, 10) > filters.toDate) return false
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

  const confirm = useCallback((orderId) => updateRemoteOrder(orderId, confirmSalesOrderRemote), [updateRemoteOrder])
  const cancel = useCallback((orderId) => updateRemoteOrder(orderId, cancelSalesOrderRemote), [updateRemoteOrder])
  const fulfill = useCallback((orderId, items, notes = '') => {
    if (!currentFirmId) return null
    return fulfillSalesOrderRemote(currentFirmId, orderId, items, notes).then((updated) => {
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
    fulfill,
  }
}
