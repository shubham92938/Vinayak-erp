import { createOne, deleteOne, getPath, listAll, postAction, updateOne } from './firmApi'
import { normalizeExpense, normalizeFundTransfer, normalizePayment, normalizeTransaction } from './normalizers'

export const listPaymentsInRemote = (firmId, params = {}) => listAll(firmId, 'payments-in', params, { normalize: normalizePayment })
export const listPaymentsOutRemote = (firmId, params = {}) => listAll(firmId, 'payments-out', params, { normalize: normalizePayment })

export function createPaymentInRemote(firmId, payment) {
  return createOne(firmId, 'payments-in', {
    ...(payment.customerId ? { customerId: payment.customerId } : {}),
    ...(payment.invoiceId ? { invoiceId: payment.invoiceId } : {}),
    accountId: payment.accountId,
    amount: Number(payment.amount),
    paymentDate: payment.paymentDate,
    mode: payment.mode,
    notes: payment.notes ?? '',
  }, normalizePayment)
}

export function createPaymentOutRemote(firmId, payment) {
  return createOne(firmId, 'payments-out', {
    ...(payment.purchaseId ? { purchaseId: payment.purchaseId } : {}),
    ...(payment.vendorId ? { vendorId: payment.vendorId } : {}),
    accountId: payment.accountId,
    amount: Number(payment.amount),
    paymentDate: payment.paymentDate,
    mode: payment.mode,
    notes: payment.notes ?? '',
  }, normalizePayment)
}

export const listExpensesRemote = (firmId, params = {}) => listAll(firmId, 'expenses', params, { normalize: normalizeExpense })

export function createExpenseRemote(firmId, expense) {
  return createOne(firmId, 'expenses', {
    type: expense.type,
    category: expense.category ?? '',
    description: expense.description ?? '',
    amount: Number(expense.amount),
    mode: expense.mode ?? 'Cash',
    accountId: expense.accountId,
    expenseDate: expense.expenseDate ?? expense.date,
    notes: expense.notes ?? '',
  }, normalizeExpense)
}

export function updateExpenseRemote(firmId, expenseId, expense) {
  const body = {}
  ;['type', 'category', 'description', 'mode', 'notes'].forEach((key) => {
    if (expense[key] !== undefined) body[key] = expense[key]
  })
  return updateOne(firmId, 'expenses', expenseId, body, normalizeExpense)
}

export function cancelExpenseRemote(firmId, expenseId) {
  return deleteOne(firmId, 'expenses', expenseId)
}

export const listFundTransfersRemote = (firmId, params = {}) => listAll(firmId, 'fund-transfers', params, { normalize: normalizeFundTransfer })

export function createFundTransferRemote(firmId, data) {
  return createOne(firmId, 'fund-transfers', {
    fromAccountId: data.fromAccountId,
    toAccountId: data.toAccountId,
    amount: Number(data.amount),
    transferDate: data.transferDate,
    notes: data.notes ?? '',
  }, normalizeFundTransfer)
}

export const listTransactionsRemote = (firmId, params = {}) => listAll(firmId, 'transactions', params, { normalize: normalizeTransaction })

export async function getBalanceRemote(firmId, params = {}) {
  const result = await getPath(firmId, 'balance', params)
  const data = result.data ?? {}
  const accounts = Array.isArray(data) ? data : data.accounts ?? data.items ?? []
  return {
    ...(Array.isArray(data) ? {} : data),
    accounts: (Array.isArray(accounts) ? accounts : []).map((account) => ({
      ...account,
      id: account.id ?? account._id,
      currentBalance: Number(account.currentBalance ?? account.balance ?? 0),
      balance: Number(account.balance ?? account.currentBalance ?? 0),
      openingBalance: Number(account.openingBalance ?? 0),
    })),
  }
}

export function getProfitLossRemote(firmId, params = {}) {
  return getPath(firmId, 'profit-loss', params).then((result) => result.data)
}

function collectionData(value) {
  if (Array.isArray(value)) return value
  for (const key of ['items', 'rows', 'records', 'transactions', 'alerts', 'products', 'series', 'data']) {
    if (Array.isArray(value?.[key])) return value[key]
    if (key === 'data' && value?.[key] && typeof value[key] === 'object') {
      const nested = collectionData(value[key])
      if (nested.length > 0 || Object.prototype.hasOwnProperty.call(value[key], 'items')) return nested
    }
  }
  return []
}

export function getDashboardRemote(firmId, path, params = {}) {
  return getPath(firmId, `dashboard/${path}`, params).then((result) => {
    const data = result.data ?? {}
    if (path === 'summary') return data.summary ?? data
    if (path === 'pending-orders') {
      return {
        ...data,
        salesOrders: collectionData(data.salesOrders),
        purchaseOrders: collectionData(data.purchaseOrders),
      }
    }
    return collectionData(data)
  })
}

export function getReportRemote(firmId, path, params = {}) {
  return getPath(firmId, `reports/${path}`, params).then((result) => result.data?.report ?? result.data)
}

export { postAction }
