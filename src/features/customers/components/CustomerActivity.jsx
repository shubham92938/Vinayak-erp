import { useCallback } from 'react'
import { formatMoney } from '../utils/customerUtils'
import { listSalesRemote } from '../../sales/services/saleApiService'
import { listPaymentsInRemote } from '../../../core/api/financeApi'
import { listTransactionsRemote } from '../../transactions/services/transactionApiService'
import { errorMessage } from '../../../core/api/firmApi'
import { useFirmContext } from '../../../context/hooks'
import useFirmQuery from '../../../hooks/useFirmQuery'

const SALE_EVENT_TYPES = { Invoice: 'new-sale', Challan: 'challan-created' }

function formatDateTime(value) {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(parsed)
}

export default function CustomerActivity({ customerId }) {
  const { currentFirmId } = useFirmContext()
  const fetchActivity = useCallback(async (firmId) => {
    const [sales, payments, transactions] = await Promise.all([
      listSalesRemote(firmId, { customerId }),
      listPaymentsInRemote(firmId, { customerId }),
      listTransactionsRemote(firmId, { customerId }),
    ])
    return buildEvents(customerId, sales, payments, transactions)
  }, [customerId])
  const { data: events = [], loading, error } = useFirmQuery(fetchActivity, [customerId], { initialData: [] })

  if (loading || !currentFirmId) return <p className="customers-empty">Loading customer activity…</p>
  if (error) return <p className="customers-empty">Unable to load activity: {errorMessage(error)}</p>
  if (events.length === 0) return <p className="customers-empty">No activity for this customer yet.</p>

  return (
    <ul className="customers-activity">
      {events.map((event) => (
        <li key={event.id} className="customers-activity__item">
          <span className={`customers-activity__type customers-activity__type--${event.type}`}>{event.type}</span>
          <div className="customers-activity__text">
            <strong>{event.title}</strong>
            <span>{event.amount ? formatMoney(event.amount) : ''}</span>
            <small>{formatDateTime(event.date)}</small>
          </div>
        </li>
      ))}
    </ul>
  )
}

function buildEvents(customerId, sales, payments, transactions = []) {
  const events = []
  sales.filter((sale) => sale.customerId === customerId).slice(0, 10).forEach((sale) => {
    events.push({
      id: `ev-${sale.id}`,
      type: SALE_EVENT_TYPES[sale.type] ?? 'new-sale',
      title: sale.type === 'Invoice' ? `Invoice ${sale.number} issued` : `Challan ${sale.number} delivered`,
      amount: sale.total,
      date: sale.date,
    })
    if (Number(sale.subsidyAmount) > 0) {
      events.push({
        id: `ev-${sale.id}-subsidy`,
        type: 'subsidy-applied',
        title: `Subsidy ${sale.subsidyRate}% applied to ${sale.number}`,
        amount: sale.subsidyAmount,
        date: sale.date,
      })
    }
  })
  payments.filter((payment) => payment.customerId === customerId).slice(0, 5).forEach((payment) => {
    events.push({
      id: `ev-${payment.id}`,
      type: 'payment-received',
      title: 'Payment received',
      amount: payment.amount,
      date: payment.date ?? payment.paymentDate,
    })
  })
  transactions.filter((transaction) => transaction.customerId === customerId).slice(0, 5).forEach((transaction) => {
    events.push({
      id: `ev-${transaction.id}`,
      type: transaction.amount >= 0 ? 'money-in' : 'money-out',
      title: transaction.description ?? transaction.type,
      amount: Math.abs(transaction.amount ?? 0),
      date: transaction.date,
    })
  })
  return events.sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime()).slice(0, 15)
}
