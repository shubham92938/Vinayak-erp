import { createOne, getOne, getPath, listAll, postAction, updateOne } from '../../../core/api/firmApi'
import { normalizeSale as normalizeBaseSale } from '../../../core/api/normalizers'

export function normalizeSale(rawSale) {
  const raw = normalizeBaseSale(rawSale)
  return {
    ...raw,
    type: raw.type ?? 'Invoice',
    customer: raw.customerSnapshot,
    customerName: raw.customerSnapshot?.name ?? raw.customerName ?? 'Customer',
    notes: raw.notes ?? '',
  }
}

function toSaleInput(data = {}) {
  return {
    customerId: data.customerId,
    type: data.type ?? 'Invoice',
    items: (data.items ?? []).map((item) => ({
      productId: item.productId,
      quantity: Number(item.quantity ?? item.qty ?? 0),
      ...(item.price !== undefined ? { price: Number(item.price) } : {}),
      ...(item.taxPct !== undefined ? { taxPct: Number(item.taxPct) } : {}),
      ...(item.discount !== undefined ? { discount: Number(item.discount) } : {}),
    })),
    ...(data.discount !== undefined ? { discount: Number(data.discount) } : {}),
    ...(data.advance !== undefined ? { advance: Number(data.advance) } : {}),
    ...(data.advance > 0 && data.advanceAccountId ? { advanceAccountId: data.advanceAccountId } : {}),
    ...(data.paymentMode ? { paymentMode: data.paymentMode } : {}),
    ...(data.notes !== undefined ? { notes: data.notes } : {}),
    ...(data.saleDate ? { saleDate: data.saleDate } : {}),
    ...(data.documentNumber ? { documentNumber: data.documentNumber } : {}),
    ...(data.farmerType ? { farmerType: data.farmerType } : {}),
    ...(data.subsidyRate !== undefined ? { subsidyRate: Number(data.subsidyRate) } : {}),
    ...(data.subsidyAmount !== undefined ? { subsidyAmount: Number(data.subsidyAmount) } : {}),
  }
}

export async function listSalesRemote(firmId, params = {}) {
  return listAll(firmId, 'sales', { sortBy: 'saleDate', sortOrder: 'desc', ...params }, { normalize: normalizeSale })
}

export async function getSaleRemote(firmId, saleId) {
  return getOne(firmId, 'sales', saleId, normalizeSale)
}

export async function createSaleRemote(firmId, saleData) {
  return createOne(firmId, 'sales', toSaleInput(saleData), normalizeSale)
}

export async function updateSaleRemote(firmId, saleId, saleData) {
  const body = {}
  ;['notes', 'paymentMode', 'buyerType', 'saleType'].forEach((field) => {
    if (saleData[field] !== undefined) body[field] = saleData[field]
  })
  return updateOne(firmId, 'sales', saleId, body, normalizeSale)
}

export async function recordSalePaymentRemote(firmId, saleId, payment) {
  return postAction(firmId, `sales/${saleId}/payments`, {
    accountId: payment.accountId,
    amount: Number(payment.amount),
    paymentDate: payment.paymentDate,
    mode: payment.mode,
    notes: payment.notes ?? '',
  }, (value) => value)
}

export async function cancelSaleRemote(firmId, saleId) {
  return postAction(firmId, `sales/${saleId}/cancel`, null, normalizeSale)
}

export async function getSalePaymentsRemote(firmId, saleId) {
  const result = await getPath(firmId, `sales/${saleId}/payments`, { page: 1, pageSize: 200 })
  return Array.isArray(result.data) ? result.data : result.data?.items ?? []
}

export async function getSalePrintDataRemote(firmId, saleId) {
  const result = await getPath(firmId, `sales/${saleId}/print-data`)
  return result.data
}
