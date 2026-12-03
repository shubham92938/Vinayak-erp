import { apiGet, apiPost } from '../../../core/apiClient'

function encode(value) {
  return encodeURIComponent(value)
}

export function normalizePurchase(rawPurchase) {
  const raw = rawPurchase ?? {}
  const items = (Array.isArray(raw.items) ? raw.items : []).map((item) => ({
    ...item,
    qty: Number(item.qty ?? item.quantity ?? 0),
    quantity: Number(item.quantity ?? item.qty ?? 0),
    price: Number(item.price ?? 0),
    taxPct: Number(item.taxPct ?? 0),
  }))
  return {
    ...raw,
    id: raw.id ?? raw._id,
    number: raw.number ?? raw.id ?? raw._id,
    vendorId: raw.vendorId,
    vendorName: raw.vendorName ?? raw.vendorSnapshot?.name ?? 'Vendor',
    purchaseDate: raw.purchaseDate ?? raw.date ?? raw.createdAt,
    items,
    total: Number(raw.total ?? 0),
    paid: Number(raw.paid ?? raw.advance ?? 0),
    due: Number(raw.due ?? Math.max(0, Number(raw.total ?? 0) - Number(raw.paid ?? raw.advance ?? 0))),
    status: raw.status ?? 'Pending',
  }
}

export function normalizePaymentOut(rawPayment) {
  const raw = rawPayment ?? {}
  return {
    ...raw,
    id: raw.id ?? raw._id,
    date: raw.date ?? raw.paymentDate ?? raw.createdAt,
    paymentDate: raw.paymentDate ?? raw.date,
    amount: Number(raw.amount ?? 0),
    status: String(raw.status ?? 'active').toLowerCase() === 'active' ? 'Paid' : raw.status,
  }
}

export function normalizeExpense(rawExpense) {
  const raw = rawExpense ?? {}
  return {
    ...raw,
    id: raw.id ?? raw._id,
    date: raw.date ?? raw.expenseDate ?? raw.createdAt,
    expenseDate: raw.expenseDate ?? raw.date,
    amount: Number(raw.amount ?? 0),
  }
}

export async function listPurchasesRemote(firmId, params = {}) {
  const query = new URLSearchParams({ page: '1', pageSize: '200', ...params })
  const result = await apiGet(`/firms/${encode(firmId)}/purchases?${query.toString()}`)
  return (Array.isArray(result.data) ? result.data : []).map(normalizePurchase)
}

export async function listPaymentsOutRemote(firmId, params = {}) {
  const query = new URLSearchParams({ page: '1', pageSize: '200', ...params })
  const result = await apiGet(`/firms/${encode(firmId)}/payments-out?${query.toString()}`)
  return (Array.isArray(result.data) ? result.data : []).map(normalizePaymentOut)
}

export async function createPaymentOutRemote(firmId, payment) {
  const result = await apiPost(`/firms/${encode(firmId)}/payments-out`, {
    ...(payment.purchaseId ? { purchaseId: payment.purchaseId } : { vendorId: payment.vendorId }),
    accountId: payment.accountId,
    amount: Number(payment.amount),
    paymentDate: payment.paymentDate,
    mode: payment.mode,
    notes: payment.notes ?? '',
  })
  return normalizePaymentOut(result.data)
}

export async function listExpensesRemote(firmId, params = {}) {
  const query = new URLSearchParams({ page: '1', pageSize: '200', ...params })
  const result = await apiGet(`/firms/${encode(firmId)}/expenses?${query.toString()}`)
  return (Array.isArray(result.data) ? result.data : []).map(normalizeExpense)
}

export async function createExpenseRemote(firmId, expense) {
  const result = await apiPost(`/firms/${encode(firmId)}/expenses`, {
    type: expense.type,
    category: expense.category ?? expense.type,
    description: expense.description ?? '',
    amount: Number(expense.amount),
    mode: expense.mode,
    accountId: expense.accountId,
    expenseDate: expense.expenseDate,
    notes: expense.notes ?? '',
  })
  return normalizeExpense(result.data)
}
