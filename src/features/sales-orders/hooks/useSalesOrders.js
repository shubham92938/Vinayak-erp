import { useCallback, useMemo } from 'react'
import { useFirmContext } from '../../../context/hooks'
import { loadResource } from '../../../core/firmResources'
import useFirmQuery from '../../../hooks/useFirmQuery'
import {
  cancelSalesOrderRemote,
  confirmSalesOrderRemote,
  fulfillSalesOrderRemote,
  listSalesOrdersRemote,
} from '../services/salesOrderApiService'

export default function useSalesOrders(filters = {}) {
  const { currentFirmId } = useFirmContext()
  const fetchOrders = useCallback((firmId) => listSalesOrdersRemote(firmId, filters), [filters])
  const {
    data: snapshot = [],
    loading,
    error,
    refresh,
    setData,
  } = useFirmQuery(fetchOrders, [filters], { initialData: [] })

  const orders = useMemo(() => {
    const query = String(filters.search ?? '').trim().toLowerCase()
    return snapshot.filter((order) => {
      if (query && !`${order.number} ${order.customerName} ${order.notes ?? ''}`.toLowerCase().includes(query)) return false
      if (filters.paymentMode && filters.paymentMode !== 'all' && order.paymentMode !== filters.paymentMode) return false
      if (filters.saleType && filters.saleType !== 'all' && order.saleType !== filters.saleType) return false
      if (filters.buyerType && filters.buyerType !== 'all' && order.farmerType !== filters.buyerType) return false
      if (filters.fromDate && String(order.orderDate).slice(0, 10) < filters.fromDate) return false
      if (filters.toDate && String(order.orderDate).slice(0, 10) > filters.toDate) return false
      return true
    })
  }, [filters, snapshot])

  const updateOrder = useCallback((orderId, operation) => {
    if (!currentFirmId) return null
    return operation(currentFirmId, orderId).then((updated) => {
      setData((current) => current.map((order) => order.id === orderId ? updated : order))
      return updated
    })
  }, [currentFirmId, setData])

  const confirm = useCallback((orderId) => updateOrder(orderId, confirmSalesOrderRemote), [updateOrder])
  const cancel = useCallback((orderId) => updateOrder(orderId, cancelSalesOrderRemote), [updateOrder])
  const fulfill = useCallback((orderId, items, notes = '') => {
    if (!currentFirmId) return null
    return fulfillSalesOrderRemote(currentFirmId, orderId, items, notes).then((updated) => {
      setData((current) => current.map((order) => order.id === orderId ? updated : order))
      void loadResource('products', { force: true }).catch(() => undefined)
      return updated
    })
  }, [currentFirmId, setData])

  return {
    orders,
    allOrders: snapshot,
    loading,
    error,
    refresh,
    confirm,
    cancel,
    fulfill,
  }
}
