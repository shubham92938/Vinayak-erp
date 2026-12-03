import { useCallback, useMemo } from 'react'
import { useFirmContext } from '../../../context/hooks'
import { normalizeFarmerType } from '../../../core/farmerSubsidy'
import useFirmQuery from '../../../hooks/useFirmQuery'
import { cancelSaleRemote, listSalesRemote } from '../services/saleApiService'

export default function useSales(filters = {}) {
  const { currentFirmId } = useFirmContext()
  const fetchSales = useCallback((firmId) => listSalesRemote(firmId, filters), [filters])
  const {
    data: remoteSales = [],
    loading,
    error,
    refresh: queryRefresh,
    setData,
  } = useFirmQuery(fetchSales, [filters], { initialData: [] })

  const sales = useMemo(() => {
    const query = String(filters.search ?? '').trim().toLowerCase()
    return remoteSales.filter((sale) => {
      if (query && !`${sale.number} ${sale.customerName} ${sale.notes ?? ''}`.toLowerCase().includes(query)) return false
      if (filters.paymentMode && filters.paymentMode !== 'all' && sale.paymentMode !== filters.paymentMode) return false
      if (filters.buyerType && filters.buyerType !== 'all' && normalizeFarmerType(sale.farmerType ?? sale.buyerType) !== filters.buyerType) return false
      if (filters.dateFilter === 'today') {
        const date = new Date(sale.date)
        const now = new Date()
        if (date.toISOString().slice(0, 10) !== now.toISOString().slice(0, 10)) return false
      }
      if (filters.dateFilter === 'month') {
        const date = new Date(sale.date)
        const now = new Date()
        if (date.getMonth() !== now.getMonth() || date.getFullYear() !== now.getFullYear()) return false
      }
      return true
    })
  }, [filters, remoteSales])

  const cancel = useCallback(async (saleId) => {
    if (!currentFirmId) return null
    const updated = await cancelSaleRemote(currentFirmId, saleId)
    setData((current) => current.map((sale) => sale.id === saleId ? updated : sale))
    return updated
  }, [currentFirmId, setData])

  return {
    sales,
    allSales: remoteSales,
    loading,
    error,
    refresh: queryRefresh,
    cancel,
  }
}
