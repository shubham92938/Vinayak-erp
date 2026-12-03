import { useCallback } from 'react'
import { useFirmContext } from '../../../context/hooks'
import useFirmQuery from '../../../hooks/useFirmQuery'
import { listSalesRemote } from '../../sales/services/saleApiService'
import { formatDate, formatMoney } from '../utils/customerUtils'
import { errorMessage } from '../../../core/api/firmApi'

export default function CustomerSalesHistory({ customerId, title = 'Sales History', emptyLabel = 'No sales recorded for this customer yet.' }) {
  const { currentFirmId } = useFirmContext()
  const fetchSales = useCallback((firmId) => listSalesRemote(firmId, { customerId }), [customerId])
  const { data: sales = [], loading, error } = useFirmQuery(fetchSales, [customerId], { initialData: [] })
  const orderedSales = [...sales]
    .filter((sale) => sale.customerId === customerId)
    .sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime())

  if (loading || !currentFirmId) return <p className="customers-empty">Loading sales history…</p>
  if (error) return <p className="customers-empty">Unable to load sales history: {errorMessage(error)}</p>
  if (orderedSales.length === 0) {
    return <section className="customers-history"><h3 className="customers-history__title">{title}</h3><p className="customers-empty">{emptyLabel}</p></section>
  }

  return (
    <section className="customers-history">
      <h3 className="customers-history__title">{title}</h3>
      <div className="customers-history__table-wrap">
        <table className="customers-history__table">
          <thead><tr><th>Type</th><th>Number</th><th>Date</th><th className="money">Gross</th><th className="money">Subsidy</th><th className="money">Payable</th><th className="money">Paid</th><th className="money">Outstanding</th><th>Status</th></tr></thead>
          <tbody>
            {orderedSales.map((sale) => (
              <tr key={sale.id}>
                <td>{sale.type}</td>
                <td>{sale.number}</td>
                <td>{formatDate(sale.date)}</td>
                <td className="money">{formatMoney(sale.grossTotal ?? sale.total)}</td>
                <td className="money">{formatMoney(sale.subsidyAmount)}</td>
                <td className="money">{formatMoney(sale.total)}</td>
                <td className="money">{formatMoney(sale.paid)}</td>
                <td className="money">{formatMoney(sale.due)}</td>
                <td>{sale.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
