/**
 * Sales orders store (Part 5). Interconnects with products.
 */
import { getProducts, updateProductQuantity } from '../features/products/services/productService'
import { DEFAULT_FIRM_ID } from '../config/firms'
import { getActiveFirmId } from './firmContextStore'
import { nextNumber } from './numbers'
import { calculateSubsidy, getFarmerSubsidyRate, normalizeFarmerType } from './farmerSubsidy'
import { isStabilityModeEnabled } from './stabilityMode'
import { STABILITY_SALES_ORDERS } from './stabilityData'
import { DEMO_SALES_ORDERS } from './demoData'

export const mockSalesOrders = (isStabilityModeEnabled() ? STABILITY_SALES_ORDERS : DEMO_SALES_ORDERS)
  .map((order) => ({
    ...order,
    farmerType: normalizeFarmerType(order.farmerType ?? order.buyerType ?? order.customerType),
    items: order.items.map((item) => ({ ...item })),
    fulfilledItems: (order.fulfilledItems ?? []).map((item) => ({ ...item })),
  }))

function inferFirmId(record) {
  return record.firmId ?? getProducts().find((product) => product.id === record.items?.[0]?.productId)?.firmId ?? DEFAULT_FIRM_ID
}

mockSalesOrders.forEach((order) => {
  order.firmId = inferFirmId(order)
  if (!order.fulfilledItems) {
    let remaining = Number(order.fulfilledQty ?? 0)
    order.fulfilledItems = order.items.map((item) => {
      const qty = Math.min(Number(item.qty ?? 0), remaining)
      remaining -= qty
      return { productId: item.productId, qty }
    }).filter((item) => item.qty > 0)
  }
})

function inActiveFirm(record) {
  const activeFirmId = getActiveFirmId()
  return !activeFirmId || record.firmId === activeFirmId
}

export function getSalesOrders(filters = {}) {
  const { search, status } = filters
  const query = String(search ?? '').trim().toLowerCase()

  return mockSalesOrders
    .filter((order) => {
      if (!inActiveFirm(order)) return false
      if (query && !`${order.number} ${order.customerName}`.toLowerCase().includes(query)) return false
      if (status && status !== 'all' && order.status !== status) return false
      return true
    })
    .sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime())
}

export function getSalesOrderById(id) {
  return mockSalesOrders.find((order) => order.id === id && inActiveFirm(order)) ?? null
}

export function createSalesOrder(data) {
  const items = data.items.map((item) => ({ ...item }))
  const subtotal = items.reduce((sum, item) => sum + Number(item.qty ?? 0) * Number(item.price ?? 0), 0)
  const taxTotal = items.reduce((sum, item) => sum + (Number(item.qty ?? 0) * Number(item.price ?? 0) * Number(item.taxPct ?? 18)) / 100, 0)
  const documentDiscount = Math.max(0, Number(data.discount ?? 0))
  const farmerType = normalizeFarmerType(data.farmerType ?? data.buyerType)
  const subsidy = calculateSubsidy({
    subtotal: Math.max(0, subtotal - documentDiscount),
    taxTotal,
    farmerType,
    subsidyRate: data.subsidyRate ?? getFarmerSubsidyRate(farmerType),
    subsidyAmount: data.subsidyAmount,
  })
  const grossTotal = Math.max(0, subtotal + taxTotal - documentDiscount)
  const advance = Math.min(subsidy.payable, Math.max(0, Number(data.advance ?? 0)))
  const order = {
    id: nextId('SO'),
    number: nextNumber('SO'),
    customerId: data.customerId,
    customerName: data.customerName,
    orderDate: data.orderDate ?? data.date ?? new Date().toISOString(),
    expectedDelivery: data.expectedDelivery ?? '',
    items,
    discount: documentDiscount,
    subtotal,
    taxTotal,
    grossTotal,
    subsidyRate: subsidy.rate,
    subsidyAmount: subsidy.amount,
    farmerType,
    total: subsidy.payable,
    due: Math.max(0, subsidy.payable - advance),
    advance,
    paymentMode: data.paymentMode ?? data.paymentType ?? '',
    saleType: data.saleType ?? data.orderType ?? 'Retail',
    orderType: data.orderType ?? '',
    invoiceType: data.invoiceType ?? '',
    vehicleNumber: data.vehicleNumber ?? '',
    driverNumber: data.driverNumber ?? '',
    reference: data.reference ?? '',
    notes: data.notes ?? '',
    status: 'Draft',
    fulfilledQty: 0,
    fulfilledItems: [],
    firmId: getActiveFirmId() ?? data.firmId ?? DEFAULT_FIRM_ID,
  }
  mockSalesOrders.push(order)
  return { ...order, items: order.items.map((item) => ({ ...item })) }
}

export function updateSalesOrder(id, updates) {
  const order = getSalesOrderById(id)
  if (!order) return null
  const index = mockSalesOrders.findIndex((entry) => entry.id === id && inActiveFirm(entry))
  const updated = { ...mockSalesOrders[index], ...updates, firmId: mockSalesOrders[index].firmId }
  mockSalesOrders[index] = updated
  return { ...updated }
}

export function confirmSalesOrder(id) {
  return updateSalesOrder(id, { status: 'Confirmed' })
}

export function fulfillSalesOrder(id, qty) {
  const order = getSalesOrderById(id)
  if (!order) return null

  const requestedQty = Math.max(0, Number(qty ?? 0))
  const currentFulfilledItems = Array.isArray(order.fulfilledItems)
    ? order.fulfilledItems.map((item) => ({ ...item }))
    : []
  const totalQty = order.items.reduce((sum, item) => sum + Number(item.qty ?? 0), 0)
  const targetQty = Math.min(totalQty, requestedQty)
  let remaining = targetQty
  const fulfilledItems = []

  // The detail form accepts a target fulfilled quantity, not an increment. By
  // calculating the delta per line, repeating the same update is idempotent;
  // lowering the target restores stock for the unfulfilled quantity.
  for (const item of order.items) {
    const lineTarget = Math.min(Number(item.qty ?? 0), remaining)
    const previous = currentFulfilledItems.find((entry) => entry.productId === item.productId)?.qty ?? 0
    const delta = lineTarget - previous
    const product = getProducts().find((entry) => entry.id === item.productId)

    if (product && product.stockTracking !== false && delta !== 0) {
      updateProductQuantity(product.id, (product.quantity ?? 0) - delta)
    }

    if (lineTarget > 0) fulfilledItems.push({ productId: item.productId, qty: lineTarget })
    remaining -= lineTarget
  }

  order.fulfilledItems = fulfilledItems
  order.fulfilledQty = fulfilledItems.reduce((sum, item) => sum + Number(item.qty ?? 0), 0)
  order.status = order.fulfilledQty >= totalQty ? 'Completed' : 'Partially Fulfilled'
  return { ...order, items: order.items.map((item) => ({ ...item })), fulfilledItems: fulfilledItems.map((item) => ({ ...item })) }
}

export function cancelSalesOrder(id) {
  return updateSalesOrder(id, { status: 'Cancelled' })
}

export const SALES_ORDER_STATUSES = [
  { value: 'all', label: 'All statuses' },
  { value: 'Draft', label: 'Draft' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Confirmed', label: 'Confirmed' },
  { value: 'Processing', label: 'Processing' },
  { value: 'Partially Fulfilled', label: 'Partially Fulfilled' },
  { value: 'Completed', label: 'Completed' },
  { value: 'Cancelled', label: 'Cancelled' },
]

export function nextId(prefix) {
  return `${prefix}-${Math.floor(Math.random() * 90000) + 10000}`
}
