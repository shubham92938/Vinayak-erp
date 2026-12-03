import { apiDelete, apiGet, apiPatch, apiPost } from '../../../core/apiClient'

function encode(value) {
  return encodeURIComponent(value)
}

function normalizePurchaseOrder(rawOrder) {
  const raw = rawOrder ?? {}
  const items = (Array.isArray(raw.items) ? raw.items : []).map((item) => ({
    ...item,
    qty: Number(item.qty ?? item.quantity ?? 0),
    quantity: Number(item.quantity ?? item.qty ?? 0),
    price: Number(item.price ?? 0),
    taxPct: Number(item.taxPct ?? 0),
  }))
  const subtotal = Number(raw.subtotal ?? 0)
  const taxTotal = Number(raw.taxTotal ?? 0)
  const grossTotal = Number(raw.grossTotal ?? subtotal + taxTotal)

  return {
    ...raw,
    id: raw.id ?? raw._id,
    number: raw.number ?? raw.id ?? raw._id,
    vendorId: raw.vendorId,
    vendorName: raw.vendorName ?? raw.vendorSnapshot?.name ?? 'Vendor',
    vendorSnapshot: raw.vendorSnapshot,
    orderDate: raw.orderDate ?? raw.createdAt,
    expectedDelivery: raw.expectedDelivery,
    items,
    subtotal,
    taxTotal,
    grossTotal,
    discount: Number(raw.discount ?? 0),
    total: Number(raw.total ?? Math.max(0, grossTotal - Number(raw.discount ?? 0))),
    receivedItems: (raw.receivedItems ?? []).map((item) => ({
      ...item,
      qty: Number(item.qty ?? item.quantity ?? 0),
      quantity: Number(item.quantity ?? item.qty ?? 0),
    })),
    receivedQty: Number(raw.receivedQty ?? 0),
    notes: raw.notes ?? '',
  }
}

function toPurchaseOrderInput(orderData = {}) {
  return {
    vendorId: orderData.vendorId,
    items: (orderData.items ?? []).map((item) => ({
      productId: item.productId,
      quantity: Number(item.quantity ?? item.qty ?? 0),
      price: Number(item.price ?? 0),
      taxPct: Number(item.taxPct ?? 0),
      ...(item.discount !== undefined ? { discount: Number(item.discount ?? 0) } : {}),
    })),
    discount: Math.max(0, Number(orderData.discount) || 0),
    expectedDelivery: orderData.expectedDelivery ?? orderData.date,
    notes: orderData.notes ?? '',
  }
}

export async function listPurchaseOrdersRemote(firmId, params = {}) {
  const query = new URLSearchParams({ page: '1', pageSize: '200', ...params })
  const result = await apiGet(`/firms/${encode(firmId)}/purchase-orders?${query.toString()}`)
  return (Array.isArray(result.data) ? result.data : []).map(normalizePurchaseOrder)
}

export async function getPurchaseOrderRemote(firmId, orderId) {
  const result = await apiGet(`/firms/${encode(firmId)}/purchase-orders/${encode(orderId)}`)
  return normalizePurchaseOrder(result.data)
}

export async function createPurchaseOrderRemote(firmId, orderData) {
  const result = await apiPost(`/firms/${encode(firmId)}/purchase-orders`, toPurchaseOrderInput(orderData))
  return normalizePurchaseOrder(result.data)
}

export async function updatePurchaseOrderRemote(firmId, orderId, orderData) {
  const result = await apiPatch(`/firms/${encode(firmId)}/purchase-orders/${encode(orderId)}`, orderData)
  return normalizePurchaseOrder(result.data)
}

export async function confirmPurchaseOrderRemote(firmId, orderId) {
  const result = await apiPost(`/firms/${encode(firmId)}/purchase-orders/${encode(orderId)}/confirm`, null)
  return normalizePurchaseOrder(result.data)
}

export async function receivePurchaseOrderRemote(firmId, orderId, items, notes = '') {
  const result = await apiPost(`/firms/${encode(firmId)}/purchase-orders/${encode(orderId)}/receive`, { items, notes })
  return normalizePurchaseOrder(result.data)
}

export async function cancelPurchaseOrderRemote(firmId, orderId) {
  const result = await apiPost(`/firms/${encode(firmId)}/purchase-orders/${encode(orderId)}/cancel`, null)
  return normalizePurchaseOrder(result.data)
}

export async function deletePurchaseOrderRemote(firmId, orderId) {
  await apiDelete(`/firms/${encode(firmId)}/purchase-orders/${encode(orderId)}`)
  return orderId
}

export { normalizePurchaseOrder }
