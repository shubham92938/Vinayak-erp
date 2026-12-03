import { apiGet, apiPost } from '../../../core/apiClient'

function encode(value) {
  return encodeURIComponent(value)
}

export function normalizePaymentIn(rawPayment) {
  const raw = rawPayment ?? {}
  return {
    ...raw,
    id: raw.id ?? raw._id,
    date: raw.date ?? raw.paymentDate,
    paymentDate: raw.paymentDate ?? raw.date,
    amount: Number(raw.amount ?? 0),
    status: String(raw.status ?? 'active').toLowerCase() === 'active' ? 'Paid' : raw.status,
  }
}

export async function listPaymentsInRemote(firmId, params = {}) {
  const query = new URLSearchParams({ page: '1', pageSize: '200', ...params })
  const result = await apiGet(`/firms/${encode(firmId)}/payments-in?${query.toString()}`)
  return (Array.isArray(result.data) ? result.data : []).map(normalizePaymentIn)
}

export async function createPaymentInRemote(firmId, payment) {
  const result = await apiPost(`/firms/${encode(firmId)}/payments-in`, {
    customerId: payment.customerId,
    invoiceId: payment.invoiceId,
    accountId: payment.accountId,
    amount: Number(payment.amount),
    paymentDate: payment.paymentDate,
    mode: payment.mode,
    notes: payment.notes ?? '',
  })
  return normalizePaymentIn(result.data)
}
