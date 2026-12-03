import { useCallback, useEffect, useMemo, useState } from 'react'
import { getTransactions as getLocalTransactions, getAccounts as getLocalAccounts } from '../../../core/store'
import { useFirmContext } from '../../../context/hooks'
import { listAccountsRemote, listTransactionsRemote } from '../services/transactionApiService'
import { listSalesRemote } from '../../sales/services/saleApiService'

export default function useTransactions(filters = {}) {
  const { currentFirmId } = useFirmContext()
  const [transactions, setTransactions] = useState(() => currentFirmId ? [] : getLocalTransactions())
  const [accounts, setAccounts] = useState(() => currentFirmId ? [] : getLocalAccounts())
  const [loading, setLoading] = useState(Boolean(currentFirmId))
  const [error, setError] = useState(null)
  const [version, setVersion] = useState(0)

  const refresh = useCallback(async () => {
    if (!currentFirmId) {
      setTransactions(getLocalTransactions())
      setAccounts(getLocalAccounts())
      setError(null)
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const [ledger, accountRows, sales] = await Promise.all([
        listTransactionsRemote(currentFirmId),
        listAccountsRemote(currentFirmId),
        listSalesRemote(currentFirmId),
      ])
      const subsidyRows = sales
        .filter((sale) => Number(sale.subsidyAmount) > 0)
        .map((sale) => ({
          id: `subsidy-${sale.id}`,
          type: 'subsidy',
          date: sale.date,
          amount: -Number(sale.subsidyAmount),
          balance: sale.due,
          description: `Subsidy ${sale.subsidyRate}% applied: ${sale.number}`,
          customerId: sale.customerId,
          referenceId: sale.id,
          firmId: currentFirmId,
        }))
      setTransactions([...ledger, ...subsidyRows])
      setAccounts(accountRows)
      setError(null)
    } catch (cause) {
      setTransactions([])
      setAccounts([])
      setError(cause)
    } finally {
      setLoading(false)
    }
  }, [currentFirmId])

  useEffect(() => {
    // Synchronize ledger data with the selected firm/API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh()
  }, [refresh, version])

  const visibleTransactions = useMemo(() => {
    const query = String(filters.search ?? '').trim().toLowerCase()
    return transactions
      .filter((txn) => {
        if (filters.type !== 'all' && txn.type !== filters.type) return false
        const start = String(filters.fromDate ?? '').slice(0, 10)
        const end = String(filters.toDate ?? '').slice(0, 10)
        const txnDate = String(txn.date ?? '').slice(0, 10)
        if (start && txnDate < start) return false
        if (end && txnDate > end) return false
        if (query && !`${txn.id} ${txn.transactionNumber ?? ''} ${txn.description ?? ''}`.toLowerCase().includes(query)) return false
        return true
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  }, [filters, transactions])

  return {
    transactions: visibleTransactions,
    accounts,
    loading,
    error,
    refresh: () => setVersion((value) => value + 1),
  }
}
