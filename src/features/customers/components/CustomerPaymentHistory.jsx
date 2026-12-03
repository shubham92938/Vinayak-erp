import { useCallback } from 'react'
import { formatDate, formatMoney } from '../utils/customerUtils'
import { listPaymentsInRemote } from '../../../core/api/financeApi'
import { errorMessage } from '../../../core/api/firmApi'
import { useFirmContext } from '../../../context/hooks'
import useFirmQuery from '../../../hooks/useFirmQuery'

export default function CustomerPaymentHistory({ customerId }) {
  const { currentFirmId } = useFirmContext()
  const fetchPayments = useCallback((firmId) => listPaymentsInRemote(firmId, { customerId }), [customerId])
  const { data: payments = [], loading, error } = useFirmQuery(fetchPayments, [customerId], { initialData: [] })
  const orderedPayments = [...payments]
    .filter((payment) => payment.customerId === customerId)
    .sort((left, right) => new Date(right.date ?? right.paymentDate).getTime() - new Date(left.date ?? left.paymentDate).getTime())

  if (loading || !currentFirmId) return <p className="customers-empty">Loading payment history…</p>
  if (error) return <p className="customers-empty">Unable to load payment history: {errorMessage(error)}</p>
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
