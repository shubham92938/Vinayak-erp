import { useEffect, useState } from 'react'
import { formatMoney } from '../utils/customerUtils'
import { getPayments, getSales } from '../../../core/salesStore'
import { getTransactions } from '../../../core/store'
import { listSalesRemote } from '../../sales/services/saleApiService'
import { listPaymentsInRemote } from '../../payment-in/services/paymentApiService'
import { useFirmContext } from '../../../context/hooks'

const SALE_EVENT_TYPES = { Invoice: 'new-sale', Challan: 'challan-created' }

function formatDateTime(value) {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(parsed)
}

export default function CustomerActivity({ customerId }) {
  const { currentFirmId } = useFirmContext()
  const [events, setEvents] = useState(() => buildLocalEvents(customerId))
  const [loading, setLoading] = useState(Boolean(currentFirmId))

  useEffect(() => {
    let active = true
    if (!currentFirmId) {
      // Keep the no-firm compatibility view backed by local records.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEvents(buildLocalEvents(customerId))
      setLoading(false)
      return () => { active = false }
    }

    setLoading(true)
    Promise.all([listSalesRemote(currentFirmId, { customerId }), listPaymentsInRemote(currentFirmId, { customerId })])
      .then(([sales, payments]) => {
        if (!active) return
        setEvents(buildEvents(customerId, sales, payments))
      })
      .catch(() => {
        if (active) setEvents([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [currentFirmId, customerId])

  if (loading) return <p className="customers-empty">Loading customer activity…</p>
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

function buildLocalEvents(customerId) {
  return buildEvents(
    customerId,
    getSales(),
    getPayments(),
    getTransactions(),
  )
}

function buildEvents(customerId, sales, payments, transactions = []) {
  const events = []
  sales
    .filter((sale) => sale.customerId === customerId)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 10)
    .forEach((sale) => {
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

  payments
    .filter((payment) => payment.customerId === customerId)
    .sort((a, b) => new Date(b.date ?? b.paymentDate).getTime() - new Date(a.date ?? a.paymentDate).getTime())
    .slice(0, 5)
    .forEach((payment) => {
      events.push({ id: `ev-${payment.id}`, type: 'payment-received', title: 'Payment received', amount: payment.amount, date: payment.date ?? payment.paymentDate })
    })

  transactions
    .filter((txn) => txn.customerId === customerId && txn.type === 'sale' && txn.balance > 0)
    .slice(0, 3)
    .forEach((txn) => {
      events.push({ id: `ev-${txn.id}`, type: 'outstanding-invoice', title: `Outstanding: ${txn.description}`, amount: txn.balance, date: txn.date })
    })

  return events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 15)
}
