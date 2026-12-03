import { useEffect, useState } from 'react'
import { formatDate, formatMoney } from '../utils/customerUtils'
import { getPaymentsIn } from '../../../core/financeStore'
import { listPaymentsInRemote } from '../../payment-in/services/paymentApiService'
import { useFirmContext } from '../../../context/hooks'

export default function CustomerPaymentHistory({ customerId }) {
  const { currentFirmId } = useFirmContext()
  const [payments, setPayments] = useState(() => currentFirmId ? [] : getPaymentsIn().filter((payment) => payment.customerId === customerId))
  const [loading, setLoading] = useState(Boolean(currentFirmId))

  useEffect(() => {
    let active = true
    if (!currentFirmId) {
      // Keep the no-firm compatibility view backed by the local store.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPayments(getPaymentsIn().filter((payment) => payment.customerId === customerId))
      setLoading(false)
      return () => { active = false }
    }

    setLoading(true)
    listPaymentsInRemote(currentFirmId, { customerId })
      .then((records) => {
        if (active) setPayments(records.filter((payment) => payment.customerId === customerId))
      })
      .catch(() => {
        if (active) setPayments([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [currentFirmId, customerId])

  const orderedPayments = [...payments].sort((a, b) => new Date(b.date ?? b.paymentDate).getTime() - new Date(a.date ?? a.paymentDate).getTime())

  if (loading) return <p className="customers-empty">Loading payment history…</p>
  if (orderedPayments.length === 0) return <p className="customers-empty">No payment history for this customer yet.</p>

  const total = orderedPayments.reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0)

  return (
    <div className="customers-payment-history">
      <div className="customers-payment-total">Total payments: {formatMoney(total)}</div>
      <div className="customers-history__table-wrap">
        <table className="customers-history__table">
          <thead><tr><th>Date</th><th>Payment Reference</th><th className="money">Amount</th><th>Mode</th><th>Status</th></tr></thead>
          <tbody>
            {orderedPayments.map((payment) => (
              <tr key={payment.id}>
                <td>{formatDate(payment.date ?? payment.paymentDate)}</td>
                <td>{payment.invoiceId ?? payment.number}</td>
                <td className="money">{formatMoney(payment.amount)}</td>
                <td>{payment.mode}</td>
                <td><span className={`customers-payment-status customers-payment-status--${String(payment.status ?? 'Paid').toLowerCase()}`}>{payment.status ?? 'Paid'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
