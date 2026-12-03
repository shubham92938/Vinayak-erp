import { useCallback, useEffect, useMemo, useState } from 'react'
import { getSalesFiltered as getLocalSalesFiltered } from '../../../core/salesStore'
import { useFirmContext } from '../../../context/hooks'
import { normalizeFarmerType } from '../../../core/farmerSubsidy'
import { cancelSaleRemote, listSalesRemote } from '../services/saleApiService'

export default function useSales(filters = {}) {
  const { currentFirmId } = useFirmContext()
  const [remoteSales, setRemoteSales] = useState(() => currentFirmId ? [] : getLocalSalesFiltered(filters))
  const [loading, setLoading] = useState(Boolean(currentFirmId))
  const [error, setError] = useState(null)
  const [version, setVersion] = useState(0)

  const refresh = useCallback(async () => {
    if (!currentFirmId) {
      setRemoteSales(getLocalSalesFiltered(filters))
      setLoading(false)
      setError(null)
      return getLocalSalesFiltered(filters)
    }

    setLoading(true)
    try {
      const sales = await listSalesRemote(currentFirmId)
      setRemoteSales(sales)
      setError(null)
      return sales
    } catch (cause) {
      setRemoteSales([])
      setError(cause)
      return []
    } finally {
      setLoading(false)
    }
  }, [currentFirmId, filters])

  useEffect(() => {
    // The hook synchronizes its snapshot with the selected firm/API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh()
  }, [refresh, version])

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
  }, [remoteSales, filters])

  const cancel = useCallback(async (saleId) => {
    if (currentFirmId) {
      const updated = await cancelSaleRemote(currentFirmId, saleId)
      setRemoteSales((current) => current.map((sale) => sale.id === saleId ? updated : sale))
      return updated
    }
    return null
  }, [currentFirmId])

  return { sales, allSales: remoteSales, loading, error, refresh: () => setVersion((value) => value + 1), cancel }
}
