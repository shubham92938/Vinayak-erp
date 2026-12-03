import { apiGet, apiPatch, apiPost } from '../../../core/apiClient'
import { buildSubsidyNote, getBackendCompatibleDiscount, readSubsidyNote, normalizeFarmerType } from '../../../core/farmerSubsidy'

function encode(value) {
  return encodeURIComponent(value)
}

function normalizeSale(rawSale) {
  const raw = rawSale ?? {}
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
  const fallbackSubsidyAmount = subsidy?.subsidyAmount ?? raw.subsidyAmount ?? 0
  const farmerType = normalizeFarmerType(subsidy?.farmerType ?? raw.farmerType ?? raw.customerSnapshot?.customerType ?? raw.buyerType)
  const subsidyRate = hasStoredSubsidy ? Number(subsidy?.subsidyRate ?? raw.subsidyRate ?? (farmerType === 'Big Farmer' ? 55 : 45)) : 0
  const subsidyAmount = hasStoredSubsidy ? Math.max(0, Number(fallbackSubsidyAmount) || 0) : 0
  // The compatibility adapter stores the subsidy in the backend's discount
  // field, so the server tax is recalculated after that discount. Recover the
  // original gross bill for the UI from the tagged subsidy metadata instead of
  // presenting a gross total that no longer reconciles with the invoice lines.
  const hasNativeGrossTotal = raw.grossTotal !== undefined && raw.grossTotal !== null
  const grossTotal = Number(hasNativeGrossTotal ? raw.grossTotal : (hasStoredSubsidy ? Number(raw.total ?? 0) + subsidyAmount : subtotal + rawTaxTotal))
  const taxTotal = hasNativeGrossTotal || !hasStoredSubsidy ? rawTaxTotal : Math.max(0, grossTotal - subtotal)

  const total = Number(raw.total ?? Math.max(0, grossTotal - subsidyAmount))
  const paid = Number(raw.paid ?? raw.advance ?? 0)

  return {
    ...raw,
    id: raw.id ?? raw._id,
    date: raw.date ?? raw.saleDate ?? raw.createdAt,
    saleDate: raw.saleDate ?? raw.date,
    customerName: raw.customerName ?? raw.customerSnapshot?.name ?? 'Customer',
    customer: raw.customerSnapshot,
    type: raw.type ?? 'Invoice',
    items,
    subtotal,
    taxTotal,
    subsidyRate,
    subsidyAmount,
    farmerType,
    grossTotal,
    total,
    paid,
    advance: Number(raw.advance ?? paid),
    due: Number(raw.due ?? Math.max(0, total - paid)),
    notes: subsidy?.userNotes ?? raw.notes ?? '',
  }
}

function toSaleInput(saleData = {}) {
  const subsidyAmount = Math.max(0, Number(saleData.subsidyAmount) || 0)
  const items = (saleData.items ?? []).map((item) => ({
    productId: item.productId,
    quantity: Number(item.quantity ?? item.qty ?? 0),
    price: Number(item.price ?? 0),
    taxPct: Number(item.taxPct ?? 0),
  }))
  const subtotal = Number(saleData.subtotal) || items.reduce((sum, item) => sum + item.quantity * item.price, 0)
  const taxTotal = Number(saleData.taxTotal) || items.reduce((sum, item) => sum + (item.quantity * item.price * item.taxPct) / 100, 0)
  const grossTotal = Number(saleData.grossTotal) || subtotal + taxTotal
  const farmerType = normalizeFarmerType(saleData.farmerType ?? saleData.buyerType)
  const note = buildSubsidyNote({
    subsidyRate: saleData.subsidyRate,
    subsidyAmount,
    farmerType,
    userNotes: saleData.notes,
  })

  const documentNumber = String(saleData.documentNumber ?? saleData.reference ?? '').trim()

  return {
    customerId: saleData.customerId,
    type: saleData.type ?? 'Invoice',
    items,
    // The current backend has a document-discount field but no subsidy field.
    // Scale that compatibility value because the backend applies discount
    // before tax; the tagged note preserves the exact subsidy metadata.
    discount: getBackendCompatibleDiscount({ subtotal, taxTotal, grossTotal, subsidyAmount }),
    subsidyRate: Number(saleData.subsidyRate) || 0,
    subsidyAmount,
    grossTotal,
    farmerType,
    advance: Math.max(0, Number(saleData.advance) || 0),
    advanceAccountId: saleData.advanceAccountId,
    paymentMode: saleData.paymentMode ?? 'Cash',
    buyerType: farmerType,
    saleType: saleData.saleType ?? 'Retail',
    notes: note,
    saleDate: saleData.saleDate ?? saleData.date,
    ...(documentNumber ? { documentNumber } : {}),
  }
}

export async function listSalesRemote(firmId, params = {}) {
  const query = new URLSearchParams({ page: '1', pageSize: '200', ...params })
  const result = await apiGet(`/firms/${encode(firmId)}/sales?${query.toString()}`)
  return (Array.isArray(result.data) ? result.data : []).map(normalizeSale)
}

export async function getSaleRemote(firmId, saleId) {
  const result = await apiGet(`/firms/${encode(firmId)}/sales/${encode(saleId)}`)
  return normalizeSale(result.data)
}

export async function createSaleRemote(firmId, saleData) {
  const result = await apiPost(`/firms/${encode(firmId)}/sales`, toSaleInput(saleData))
  return normalizeSale(result.data)
}

export async function updateSaleRemote(firmId, saleId, saleData, existingSale = null) {
  const payload = { ...saleData }
  if (payload.notes !== undefined && existingSale) {
    payload.notes = buildSubsidyNote({
      subsidyRate: existingSale.subsidyRate,
      subsidyAmount: existingSale.subsidyAmount,
      farmerType: existingSale.farmerType ?? existingSale.buyerType,
      userNotes: payload.notes,
    })
  }
  const result = await apiPatch(`/firms/${encode(firmId)}/sales/${encode(saleId)}`, payload)
  return normalizeSale(result.data)
}

export async function cancelSaleRemote(firmId, saleId) {
  const result = await apiPost(`/firms/${encode(firmId)}/sales/${encode(saleId)}/cancel`, null)
  return normalizeSale(result.data)
}

export { normalizeSale }
