/**
 * Shared sales helpers. Workspace routes use saleApiService; these legacy
 * exports remain for the existing stability/demo-only modal components.
 */
import { mockSales, getSales, getSalesFiltered, getSaleById, getPayments, updateSale, createSale } from '../../../core/salesStore'
import { getProducts } from '../../products/services/productService'
import { DEFAULT_FIRM_ID } from '../../../config/firms'
import { getActiveFirmId } from '../../../core/firmContextStore'
import { calculateSubsidy, getFarmerSubsidyRate, normalizeFarmerType } from '../../../core/farmerSubsidy'
import { createSaleRemote } from './saleApiService'

export { getSales, getSalesFiltered, getSaleById, getPayments, updateSale, mockSales, createSale, createSaleRemote }

export function getProductsForSale() {
  const activeFirmId = getActiveFirmId()
  return getProducts().filter((product) => !activeFirmId || product.firmId === activeFirmId).map((product) => ({
    id: product.id,
    name: product.name,
    code: product.code,
    unit: product.unit,
    sellingPrice: product.sellingPrice ?? product.selling_price,
    buyingPrice: product.buyingPrice,
    quantity: product.quantity,
  }))
}

export function createChallan({ customerId, customerName, items, discount, date, notes, farmerType, subsidyRate, subsidyAmount }) {
  const { subtotal, taxTotal } = computeTotals(items, discount)
  const subsidy = calculateSubsidy({ subtotal, taxTotal, farmerType, subsidyRate, subsidyAmount })
  const challan = {
    id: `CHL-${Math.floor(Math.random() * 100000)}`,
    number: `CHAL-${String(mockSales.length + 1).padStart(6, '0')}`,
    type: 'Challan',
    customerId,
    customerName,
    date,
    items,
    discount: Number(discount ?? 0),
    subtotal,
    taxTotal,
    grossTotal: subtotal + taxTotal,
    subsidyRate: subsidy.rate,
    subsidyAmount: subsidy.amount,
    farmerType: normalizeFarmerType(farmerType),
    total: subsidy.payable,
    advance: 0,
    paid: 0,
    due: subsidy.payable,
    status: 'Delivered',
    notes: notes ?? '',
    firmId: getActiveFirmId() ?? DEFAULT_FIRM_ID,
  }
  mockSales.push(challan)
  return { ...challan }
}

function computeTotals(items = [], discount) {
  const subtotal = items.reduce((sum, item) => sum + Number(item.qty ?? item.quantity ?? 0) * Number(item.price ?? 0), 0)
  const taxTotal = Math.round((subtotal * 0.18 + Number.EPSILON) * 100) / 100
  return { subtotal, taxTotal, total: subtotal + taxTotal - Number(discount ?? 0) }
}

export function getSaleTotals(sale = {}) {
  const items = Array.isArray(sale.items) ? sale.items : []
  const subtotal = Number.isFinite(Number(sale.subtotal))
    ? Number(sale.subtotal)
    : items.reduce((sum, item) => sum + Number(item.qty ?? item.quantity ?? 0) * Number(item.price ?? 0), 0)
  const taxTotal = Number(sale.taxTotal ?? 0)
  const grossTotal = Number(sale.grossTotal ?? (subtotal + taxTotal - Number(sale.discount ?? 0)))
  const hasStoredSubsidy = sale.subsidyAmount !== undefined || sale.subsidyRate !== undefined
  const farmerType = normalizeFarmerType(sale.farmerType ?? sale.buyerType)
  const subsidy = hasStoredSubsidy
    ? calculateSubsidy({
      subtotal: Math.max(0, subtotal - Number(sale.discount ?? 0)),
      taxTotal,
      farmerType,
      subsidyRate: sale.subsidyRate,
      subsidyAmount: sale.subsidyAmount,
    })
    : { rate: 0, amount: 0, payable: grossTotal }

  return {
    subtotal,
    taxTotal,
    discount: Number(sale.discount ?? 0),
    grossTotal,
    subsidyRate: hasStoredSubsidy ? Number(sale.subsidyRate ?? getFarmerSubsidyRate(farmerType)) : 0,
    subsidyAmount: hasStoredSubsidy ? Number(sale.subsidyAmount ?? subsidy.amount) : 0,
    total: Number.isFinite(Number(sale.total)) ? Number(sale.total) : subsidy.payable,
  }
}
