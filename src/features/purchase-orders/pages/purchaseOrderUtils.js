import { getFirmLabel as getCentralFirmLabel } from '../../users/utils/userUtils'

export function formatMoney(amount) {
  return `₹${Number(amount ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
}

export function formatDate(value) {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(parsed)
}

export function getFirmLabel(firmId) {
  return getCentralFirmLabel(firmId)
}

export function formatOrderStatus(status) {
  return status
}

export function getReceivedQuantity(order, productId) {
  return (order?.receivedItems ?? [])
    .filter((item) => item.productId === productId)
    .reduce((sum, item) => sum + Number(item.quantity ?? item.qty ?? 0), 0)
}

export function getPendingReceiptItems(order) {
  const pendingByProduct = new Map()
  for (const item of order?.items ?? []) {
    const ordered = Number(item.quantity ?? item.qty ?? 0)
    const current = pendingByProduct.get(item.productId) ?? 0
    pendingByProduct.set(item.productId, current + ordered)
  }

  return [...pendingByProduct.entries()]
    .map(([productId, ordered]) => ({
      productId,
      quantity: Math.max(0, ordered - getReceivedQuantity(order, productId)),
    }))
    .filter((item) => item.quantity > 0)
}
