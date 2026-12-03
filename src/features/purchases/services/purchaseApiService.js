import { createOne, deleteOne, getOne, listAll, postAction, updateOne } from '../../../core/api/firmApi'
import { normalizePayment, normalizePurchase } from '../../../core/api/normalizers'

function toPurchaseInput(data = {}) {
  return {
    vendorId: data.vendorId,
    ...(data.vendorInvoiceNumber ? { vendorInvoiceNumber: data.vendorInvoiceNumber } : {}),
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
    ...(data.purchaseDate ? { purchaseDate: data.purchaseDate } : {}),
    ...(data.notes !== undefined ? { notes: data.notes } : {}),
  }
}

export async function listPurchasesRemote(firmId, params = {}) {
  return listAll(firmId, 'purchases', params, { normalize: normalizePurchase })
}

export async function getPurchaseRemote(firmId, purchaseId) {
  return getOne(firmId, 'purchases', purchaseId, normalizePurchase)
}

export async function createPurchaseRemote(firmId, data) {
  return createOne(firmId, 'purchases', toPurchaseInput(data), normalizePurchase)
}

export async function updatePurchaseRemote(firmId, purchaseId, data) {
  const body = {}
  ;['notes', 'paymentMode', 'vendorInvoiceNumber'].forEach((field) => {
    if (data[field] !== undefined) body[field] = data[field]
  })
  return updateOne(firmId, 'purchases', purchaseId, body, normalizePurchase)
}

export async function cancelPurchaseRemote(firmId, purchaseId) {
  return postAction(firmId, `purchases/${purchaseId}/cancel`, null, normalizePurchase)
}

export async function deletePurchaseRemote(firmId, purchaseId) {
  return deleteOne(firmId, 'purchases', purchaseId)
}

export async function recordPurchasePaymentRemote(firmId, purchaseId, payment) {
  return postAction(firmId, `purchases/${purchaseId}/payments`, {
    accountId: payment.accountId,
    amount: Number(payment.amount),
    paymentDate: payment.paymentDate,
    mode: payment.mode,
    notes: payment.notes ?? '',
  }, (value) => value)
}

export async function getPurchasePaymentsRemote(firmId, purchaseId) {
  const result = await listAll(firmId, `purchases/${purchaseId}/payments`, {}, { normalize: normalizePayment })
  return result
}
