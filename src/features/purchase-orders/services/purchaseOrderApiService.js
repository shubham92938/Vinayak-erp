import { createOne, deleteOne, getOne, listAll, postAction, updateOne } from '../../../core/api/firmApi'
import { normalizeOrder } from '../../../core/api/normalizers'

const STATUS_LABELS = {
  draft: 'Draft',
  confirmed: 'Confirmed',
  approved: 'Approved',
  ordered: 'Ordered',
  'partially fulfilled': 'Partially Fulfilled',
  fulfilled: 'Fulfilled',
  'partially received': 'Partially Received',
  received: 'Received',
  cancelled: 'Cancelled',
}

export function normalizePurchaseOrder(rawOrder) {
  const raw = normalizeOrder(rawOrder)
  return {
    ...raw,
    number: raw.number ?? raw.id,
    vendorName: raw.vendorSnapshot?.name ?? raw.vendorName ?? 'Vendor',
    orderDate: raw.orderDate ?? raw.createdAt,
    status: STATUS_LABELS[String(raw.status).toLowerCase()] ?? raw.status,
    receivedItems: raw.receivedItems ?? [],
    receivedQty: Number(raw.receivedQty ?? raw.receivedQuantity ?? 0),
    notes: raw.notes ?? '',
  }
}

function toPurchaseOrderInput(data = {}) {
  return {
    vendorId: data.vendorId,
    items: (data.items ?? []).map((item) => ({
      productId: item.productId,
      quantity: Number(item.quantity ?? item.qty ?? 0),
      ...(item.price !== undefined ? { price: Number(item.price) } : {}),
      ...(item.taxPct !== undefined ? { taxPct: Number(item.taxPct) } : {}),
      ...(item.discount !== undefined ? { discount: Number(item.discount) } : {}),
    })),
    ...(data.discount !== undefined ? { discount: Number(data.discount) } : {}),
    ...(data.orderDate ?? data.date ? { orderDate: data.orderDate ?? data.date } : {}),
    ...(data.expectedDelivery ? { expectedDelivery: data.expectedDelivery } : {}),
    ...(data.notes !== undefined ? { notes: data.notes } : {}),
  }
}

export async function listPurchaseOrdersRemote(firmId, params = {}) {
  return listAll(firmId, 'purchase-orders', params, { normalize: normalizePurchaseOrder })
}

export async function getPurchaseOrderRemote(firmId, orderId) {
  return getOne(firmId, 'purchase-orders', orderId, normalizePurchaseOrder)
}

export async function createPurchaseOrderRemote(firmId, data) {
  return createOne(firmId, 'purchase-orders', toPurchaseOrderInput(data), normalizePurchaseOrder)
}

export async function updatePurchaseOrderRemote(firmId, orderId, data) {
  return updateOne(firmId, 'purchase-orders', orderId, { notes: data.notes ?? '' }, normalizePurchaseOrder)
}

export async function confirmPurchaseOrderRemote(firmId, orderId) {
  return postAction(firmId, `purchase-orders/${orderId}/confirm`, null, normalizePurchaseOrder)
}

export async function receivePurchaseOrderRemote(firmId, orderId, items, notes = '') {
  return postAction(firmId, `purchase-orders/${orderId}/receive`, { items, notes }, normalizePurchaseOrder)
}

export async function cancelPurchaseOrderRemote(firmId, orderId) {
  return postAction(firmId, `purchase-orders/${orderId}/cancel`, null, normalizePurchaseOrder)
}

export async function deletePurchaseOrderRemote(firmId, orderId) {
  return deleteOne(firmId, 'purchase-orders', orderId)
}
