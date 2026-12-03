import { apiGet } from '../../../core/apiClient'

function encode(value) {
  return encodeURIComponent(value)
}

export function normalizeTransaction(rawTransaction) {
  const raw = rawTransaction ?? {}
  const typeAliases = {
    payment_in: 'payment-in',
    payment_out: 'payment-out',
    sale_advance: 'payment-in',
    purchase_advance: 'payment-out',
    purchase_payment: 'payment-out',
  }
  return {
    ...raw,
    id: raw.id ?? raw._id,
    transactionNumber: raw.transactionNumber ?? raw.number ?? raw.id ?? raw._id,
    type: typeAliases[raw.type] ?? raw.type,
    date: raw.date ?? raw.createdAt,
    amount: Number(raw.amount ?? 0),
    debit: Number(raw.debit ?? (Number(raw.amount ?? 0) < 0 ? Math.abs(Number(raw.amount)) : 0)),
    credit: Number(raw.credit ?? (Number(raw.amount ?? 0) > 0 ? Number(raw.amount) : 0)),
    balance: Number(raw.balance ?? 0),
  }
}

export async function listTransactionsRemote(firmId) {
  const result = await apiGet(`/firms/${encode(firmId)}/transactions?page=1&pageSize=200`)
  return (Array.isArray(result.data) ? result.data : []).map(normalizeTransaction)
}

export async function listAccountsRemote(firmId) {
  const result = await apiGet(`/firms/${encode(firmId)}/accounts?page=1&pageSize=200`)
  const rows = Array.isArray(result.data) ? result.data : result.data?.accounts
  return Array.isArray(rows) ? rows.map((account) => ({
    ...account,
    id: account.id ?? account._id,
    openingBalance: Number(account.openingBalance ?? 0),
    currentBalance: Number(account.currentBalance ?? account.balance ?? 0),
    balance: Number(account.balance ?? account.currentBalance ?? 0),
  })) : []
}
