import { createOne, deleteOne, getOne, listAll, postAction, updateOne } from '../../../core/api/firmApi'
import { normalizeOrder } from '../../../core/api/normalizers'
import { normalizeSale } from '../../sales/services/saleApiService'

const STATUS_LABELS = {
  draft: 'Draft',
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  'partially fulfilled': 'Partially Fulfilled',
  fulfilled: 'Fulfilled',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export function normalizeSalesOrder(rawOrder) {
  const raw = normalizeOrder(rawOrder)
  return {
    ...raw,
    number: raw.number ?? raw.id,
    customerName: raw.customerSnapshot?.name ?? raw.customerName ?? 'Customer',
    orderDate: raw.orderDate ?? raw.createdAt,
    status: STATUS_LABELS[String(raw.status).toLowerCase()] ?? raw.status,
    paymentMode: raw.paymentMode ?? 'Cash',
    fulfilledItems: raw.fulfilledItems ?? [],
    fulfilledQty: Number(raw.fulfilledQty ?? raw.fulfilledQuantity ?? 0),
    notes: raw.notes ?? '',
  }
}

function toSalesOrderInput(data = {}) {
  return {
    customerId: data.customerId,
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
    ...(data.orderDate ?? data.date ? { orderDate: data.orderDate ?? data.date } : {}),
    ...(data.expectedDelivery ? { expectedDelivery: data.expectedDelivery } : {}),
    ...(data.notes !== undefined ? { notes: data.notes } : {}),
    ...(data.farmerType ? { farmerType: data.farmerType } : {}),
    ...(data.subsidyRate !== undefined ? { subsidyRate: Number(data.subsidyRate) } : {}),
    ...(data.subsidyAmount !== undefined ? { subsidyAmount: Number(data.subsidyAmount) } : {}),
  }
}

export async function listSalesOrdersRemote(firmId, params = {}) {
  return listAll(firmId, 'sales-orders', params, { normalize: normalizeSalesOrder })
}

export async function getSalesOrderRemote(firmId, orderId) {
  return getOne(firmId, 'sales-orders', orderId, normalizeSalesOrder)
}

export async function createSalesOrderRemote(firmId, data) {
  return createOne(firmId, 'sales-orders', toSalesOrderInput(data), normalizeSalesOrder)
}

export async function updateSalesOrderRemote(firmId, orderId, data) {
  return updateOne(firmId, 'sales-orders', orderId, data, normalizeSalesOrder)
}

export async function confirmSalesOrderRemote(firmId, orderId) {
  return postAction(firmId, `sales-orders/${orderId}/confirm`, null, normalizeSalesOrder)
}

export async function fulfillSalesOrderRemote(firmId, orderId, items, notes = '') {
  return postAction(firmId, `sales-orders/${orderId}/fulfill`, { items, notes }, normalizeSalesOrder)
}

export async function cancelSalesOrderRemote(firmId, orderId) {
  return postAction(firmId, `sales-orders/${orderId}/cancel`, null, normalizeSalesOrder)
}

export async function convertSalesOrderToSaleRemote(firmId, orderId, advanceAccountId) {
  return postAction(firmId, `sales-orders/${orderId}/convert-to-sale`, advanceAccountId ? { advanceAccountId } : {}, normalizeSale)
}

export async function deleteSalesOrderRemote(firmId, orderId) {
  return deleteOne(firmId, 'sales-orders', orderId)
}
