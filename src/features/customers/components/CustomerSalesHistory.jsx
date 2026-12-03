import { useEffect, useState } from 'react'
import { formatMoney, formatDate } from '../utils/customerUtils'
import { getSales } from '../../../core/salesStore'
import { listSalesRemote } from '../../sales/services/saleApiService'
import { useFirmContext } from '../../../context/hooks'

export default function CustomerSalesHistory({ customerId, title = 'Sales History', emptyLabel = 'No sales recorded for this customer yet.' }) {
  const { currentFirmId } = useFirmContext()
  const [sales, setSales] = useState(() => currentFirmId ? [] : getSales().filter((sale) => sale.customerId === customerId))
  const [loading, setLoading] = useState(Boolean(currentFirmId))

  useEffect(() => {
    let active = true
    if (!currentFirmId) {
      // Keep the no-firm compatibility view backed by the local store.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSales(getSales().filter((sale) => sale.customerId === customerId))
      setLoading(false)
      return () => { active = false }
    }

    setLoading(true)
    listSalesRemote(currentFirmId, { customerId })
      .then((records) => {
        if (active) setSales(records.filter((sale) => sale.customerId === customerId))
      })
      .catch(() => {
        if (active) setSales([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [currentFirmId, customerId])

  const orderedSales = [...sales].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  if (loading) return <p className="customers-empty">Loading sales history…</p>
  if (orderedSales.length === 0) {
    return (
      <section className="customers-history">
        <h3 className="customers-history__title">{title}</h3>
        <p className="customers-empty">{emptyLabel}</p>
      </section>
    )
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
