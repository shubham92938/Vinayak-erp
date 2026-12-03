import { useCallback, useMemo } from 'react'
import useFirmQuery from '../../../hooks/useFirmQuery'
import useFirmResource from '../../../hooks/useFirmResource'
import { listTransactionsRemote } from '../services/transactionApiService'

export default function useTransactions(filters = {}) {
  const { items: accounts } = useFirmResource('accounts')
  const fetchTransactions = useCallback((firmId) => listTransactionsRemote(firmId, {
    search: filters.search,
    type: filters.type !== 'all' ? filters.type : undefined,
    fromDate: filters.fromDate,
    toDate: filters.toDate,
  }), [filters])
  const { data: snapshot = [], loading, error, refresh } = useFirmQuery(fetchTransactions, [filters], { initialData: [] })
  const transactions = useMemo(() => [...snapshot].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()), [snapshot])
  return { transactions, accounts, loading, error, refresh }
}
