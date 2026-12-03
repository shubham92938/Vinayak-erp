import { apiDelete, apiGet, apiPatch, apiPost } from '../../../core/apiClient'
import { buildSubsidyNote, getBackendCompatibleDiscount, normalizeFarmerType, readSubsidyNote } from '../../../core/farmerSubsidy'
import { normalizeSale } from '../../sales/services/saleApiService'

function encode(value) {
  return encodeURIComponent(value)
}

function normalizeSalesOrder(rawOrder) {
  const raw = rawOrder ?? {}
  const subsidy = readSubsidyNote(raw.notes)
  const items = (Array.isArray(raw.items) ? raw.items : []).map((item) => ({
    ...item,
    qty: Number(item.qty ?? item.quantity ?? 0),
    quantity: Number(item.quantity ?? item.qty ?? 0),
    price: Number(item.price ?? 0),
    taxPct: Number(item.taxPct ?? 0),
  }))
  const subtotal = Number(raw.subtotal ?? 0)
  const rawTaxTotal = Number(raw.taxTotal ?? 0)
  const hasStoredSubsidy = Boolean(subsidy) || raw.subsidyAmount !== undefined || raw.subsidyRate !== undefined
  const farmerType = normalizeFarmerType(subsidy?.farmerType ?? raw.farmerType ?? raw.customerSnapshot?.customerType ?? raw.buyerType)
  const subsidyRate = hasStoredSubsidy ? Number(subsidy?.subsidyRate ?? raw.subsidyRate ?? 0) : 0
  const subsidyAmount = hasStoredSubsidy ? Math.max(0, Number(subsidy?.subsidyAmount ?? raw.subsidyAmount ?? raw.discount ?? 0)) : 0
  const hasNativeGrossTotal = raw.grossTotal !== undefined && raw.grossTotal !== null
  const grossTotal = Number(hasNativeGrossTotal ? raw.grossTotal : (hasStoredSubsidy ? Number(raw.total ?? 0) + subsidyAmount : subtotal + rawTaxTotal))
  const taxTotal = hasNativeGrossTotal || !hasStoredSubsidy ? rawTaxTotal : Math.max(0, grossTotal - subtotal)
  const advance = Number(raw.advance ?? 0)
  const total = Number(raw.total ?? Math.max(0, grossTotal - subsidyAmount))

  return {
    ...raw,
    id: raw.id ?? raw._id,
    number: raw.number ?? raw.id ?? raw._id,
    customerId: raw.customerId,
    customerName: raw.customerName ?? raw.customerSnapshot?.name ?? 'Customer',
    customerSnapshot: raw.customerSnapshot,
    orderDate: raw.orderDate ?? raw.createdAt,
    expectedDelivery: raw.expectedDelivery,
    items,
    subtotal,
    taxTotal,
    grossTotal,
    discount: Number(raw.discount ?? 0),
    subsidyRate,
    subsidyAmount,
    farmerType,
    total,
    advance,
    due: Number(raw.due ?? Math.max(0, total - advance)),
    paymentMode: raw.paymentMode ?? 'Cash',
    fulfilledItems: (raw.fulfilledItems ?? []).map((item) => ({
      ...item,
      qty: Number(item.qty ?? item.quantity ?? 0),
      quantity: Number(item.quantity ?? item.qty ?? 0),
    })),
    fulfilledQty: Number(raw.fulfilledQty ?? 0),
    notes: subsidy?.userNotes ?? raw.notes ?? '',
  }
}

function toSalesOrderInput(orderData = {}) {
  const subsidyAmount = Math.max(0, Number(orderData.subsidyAmount) || 0)
  const items = (orderData.items ?? []).map((item) => ({
    productId: item.productId,
    quantity: Number(item.quantity ?? item.qty ?? 0),
    price: Number(item.price ?? 0),
    taxPct: Number(item.taxPct ?? 0),
  }))
  const subtotal = Number(orderData.subtotal) || items.reduce((sum, item) => sum + item.quantity * item.price, 0)
  const taxTotal = Number(orderData.taxTotal) || items.reduce((sum, item) => sum + (item.quantity * item.price * item.taxPct) / 100, 0)
  const grossTotal = Number(orderData.grossTotal) || subtotal + taxTotal
  const farmerType = normalizeFarmerType(orderData.farmerType ?? orderData.buyerType)
  return {
    customerId: orderData.customerId,
    items,
    // The current backend applies document discounts before tax. Scale the
    // compatibility value so its server total still equals gross minus the
    // farmer subsidy stored in the tagged note.
    discount: getBackendCompatibleDiscount({ subtotal, taxTotal, grossTotal, subsidyAmount }),
    subsidyRate: Number(orderData.subsidyRate) || 0,
    subsidyAmount,
    farmerType,
    advance: Math.max(0, Number(orderData.advance) || 0),
    paymentMode: orderData.paymentMode ?? 'Cash',
    expectedDelivery: orderData.expectedDelivery ?? orderData.date,
    notes: buildSubsidyNote({
      subsidyRate: orderData.subsidyRate,
      subsidyAmount,
      farmerType,
      userNotes: orderData.notes,
    }),
  }
}

export async function listSalesOrdersRemote(firmId, params = {}) {
  const query = new URLSearchParams({ page: '1', pageSize: '200', ...params })
  const result = await apiGet(`/firms/${encode(firmId)}/sales-orders?${query.toString()}`)
  return (Array.isArray(result.data) ? result.data : []).map(normalizeSalesOrder)
}

export async function getSalesOrderRemote(firmId, orderId) {
  const result = await apiGet(`/firms/${encode(firmId)}/sales-orders/${encode(orderId)}`)
  return normalizeSalesOrder(result.data)
}

export async function createSalesOrderRemote(firmId, orderData) {
  const result = await apiPost(`/firms/${encode(firmId)}/sales-orders`, toSalesOrderInput(orderData))
  return normalizeSalesOrder(result.data)
}

export async function updateSalesOrderRemote(firmId, orderId, orderData) {
  const result = await apiPatch(`/firms/${encode(firmId)}/sales-orders/${encode(orderId)}`, orderData)
  return normalizeSalesOrder(result.data)
}

export async function confirmSalesOrderRemote(firmId, orderId) {
  const result = await apiPost(`/firms/${encode(firmId)}/sales-orders/${encode(orderId)}/confirm`, null)
  return normalizeSalesOrder(result.data)
}

export async function fulfillSalesOrderRemote(firmId, orderId, items, notes = '') {
  const result = await apiPost(`/firms/${encode(firmId)}/sales-orders/${encode(orderId)}/fulfill`, { items, notes })
  return normalizeSalesOrder(result.data)
}

export async function cancelSalesOrderRemote(firmId, orderId) {
  const result = await apiPost(`/firms/${encode(firmId)}/sales-orders/${encode(orderId)}/cancel`, null)
  return normalizeSalesOrder(result.data)
}

export async function convertSalesOrderToSaleRemote(firmId, orderId, advanceAccountId) {
  const result = await apiPost(
    `/firms/${encode(firmId)}/sales-orders/${encode(orderId)}/convert-to-sale`,
    advanceAccountId ? { advanceAccountId } : null,
  )
  return normalizeSale(result.data)
}

export async function deleteSalesOrderRemote(firmId, orderId) {
  await apiDelete(`/firms/${encode(firmId)}/sales-orders/${encode(orderId)}`)
  return orderId
}

export { normalizeSalesOrder }
