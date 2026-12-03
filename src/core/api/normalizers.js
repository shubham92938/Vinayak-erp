import { decodeFarmerProfile, getFarmerSubsidyRate, normalizeFarmerType, normalizeLandArea } from '../farmerSubsidy'

const num = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0)
const lower = (value) => String(value ?? 'active').toLowerCase()

export function normalizeProduct(raw = {}) {
  return {
    ...raw,
    id: raw.id ?? raw._id,
    categoryId: raw.categoryId ?? raw.category?._id ?? raw.category?.id ?? null,
    quantity: num(raw.quantity ?? raw.stock ?? raw.currentStock),
    minStock: num(raw.minStock ?? raw.minimumStock ?? raw.minQuantity),
    buyingPrice: num(raw.buyingPrice ?? raw.purchasePrice ?? raw.costPrice),
    sellingPrice: num(raw.sellingPrice ?? raw.salePrice ?? raw.price),
    mrp: num(raw.mrp ?? raw.maximumRetailPrice),
    stockTracking: raw.stockTracking !== false,
    image: raw.image?.url ?? raw.imageUrl ?? (typeof raw.image === 'string' ? raw.image : ''),
    status: lower(raw.status),
  }
}

export function toProductInput(data = {}, { isCreate = false } = {}) {
  const body = {}
  const set = (key, value) => { if (isCreate || data[key] !== undefined) body[key] = value }
  set('name', String(data.name ?? '').trim())
  set('code', String(data.code ?? '').trim().toUpperCase())
  set('categoryId', data.categoryId || null)
  set('unit', data.unit || 'pcs')
  set('minStock', num(data.minStock))
  set('buyingPrice', num(data.buyingPrice))
  set('sellingPrice', num(data.sellingPrice))
  set('mrp', num(data.mrp))
  set('status', lower(data.status))
  set('stockTracking', data.stockTracking !== false)
  set('description', String(data.description ?? data.notes ?? ''))
  set('notes', String(data.notes ?? ''))
  if (isCreate) body.quantity = num(data.quantity)
  return body
}

export function normalizeCategory(raw = {}) {
  return {
    ...raw,
    id: raw.id ?? raw._id,
    firmId: raw.firmId ?? raw.firm?._id ?? raw.firm?.id,
    status: lower(raw.status),
  }
}

export function normalizeCustomer(raw = {}) {
  const profile = decodeFarmerProfile(raw.notes)
  const customerType = normalizeFarmerType(raw.customerType ?? raw.farmerType ?? raw.type)
  return {
    ...raw,
    id: raw.id ?? raw._id,
    openingBalance: num(raw.openingBalance),
    currentBalance: num(raw.currentBalance ?? raw.balance ?? raw.openingBalance),
    creditLimit: num(raw.creditLimit),
    status: lower(raw.status),
    customerType,
    farmerType: customerType,
    landAreaHectares: normalizeLandArea(raw.landAreaHectares ?? raw.hectares ?? profile.landAreaHectares),
    subsidyRate: raw.subsidyRate ?? getFarmerSubsidyRate(customerType),
    notes: profile.userNotes,
  }
}

export function normalizeVendor(raw = {}) {
  return {
    ...raw,
    id: raw.id ?? raw._id,
    openingBalance: num(raw.openingBalance ?? raw.opening_balance),
    currentBalance: num(raw.currentBalance ?? raw.balance ?? raw.balanceDue ?? raw.due),
    status: lower(raw.status),
  }
}

export function toVendorInput(data = {}, { isCreate = false } = {}) {
  const body = {
    name: String(data.name ?? '').trim(),
    contactPerson: String(data.contactPerson ?? '').trim(),
    phone: String(data.phone ?? '').trim(),
    email: String(data.email ?? '').trim(),
    address: String(data.address ?? '').trim(),
    gstin: String(data.gstin ?? data.gstNumber ?? '').trim().toUpperCase(),
    status: lower(data.status),
    notes: String(data.notes ?? ''),
  }
  if (data.code) body.code = String(data.code).trim().toUpperCase()
  if (isCreate) body.openingBalance = Math.max(0, num(data.openingBalance))
  return body
}

export function normalizeAccount(raw = {}) {
  const current = num(raw.currentBalance ?? raw.balance ?? raw.amount)
  return {
    ...raw,
    id: raw.id ?? raw._id,
    type: raw.type ?? raw.accountType ?? 'Cash',
    openingBalance: num(raw.openingBalance ?? raw.opening_balance),
    currentBalance: current,
    balance: current,
    status: lower(raw.status),
  }
}

export function normalizePriceList(raw = {}) {
  return {
    ...raw,
    id: raw.id ?? raw._id,
    status: lower(raw.status),
    items: (raw.items ?? []).map((item) => ({
      ...item,
      price: num(item.price),
      discount: num(item.discount),
      tax: num(item.tax),
    })),
  }
}

const MOVEMENT_LABEL = {
  stock_in: 'stock-in',
  stock_out: 'stock-out',
  adjustment: 'adjustment',
  transfer_in: 'transfer-in',
  transfer_out: 'transfer-out',
}

export function normalizeStockMovement(raw = {}) {
  const before = num(raw.beforeQuantity ?? raw.previousStock ?? raw.previousQuantity)
  const after = num(raw.afterQuantity ?? raw.newStock ?? raw.newQuantity)
  const quantity = raw.quantity ?? raw.qty
  return {
    ...raw,
    id: raw.id ?? raw._id,
    rawType: raw.type,
    type: MOVEMENT_LABEL[raw.type] ?? raw.type,
    qty: num(quantity),
    quantity: num(quantity),
    previousStock: before,
    newStock: after,
    reference: raw.referenceType
      ? `${raw.referenceType}${raw.referenceId ? ` · ${raw.referenceId}` : ''}`
      : '',
    reason: raw.notes ?? raw.reason ?? '',
    date: raw.movementDate ?? raw.date ?? raw.createdAt,
  }
}

export function normalizeExpense(raw = {}) {
  return {
    ...raw,
    id: raw.id ?? raw._id,
    date: raw.expenseDate ?? raw.createdAt,
    expenseDate: raw.expenseDate ?? raw.date,
    amount: num(raw.amount),
    status: lower(raw.status) === 'cancelled' ? 'Cancelled' : 'Paid',
  }
}

export function normalizeFundTransfer(raw = {}) {
  return {
    ...raw,
    id: raw.id ?? raw._id,
    date: raw.transferDate ?? raw.createdAt,
    amount: num(raw.amount),
    status: lower(raw.status) === 'cancelled' ? 'Cancelled' : 'Paid',
  }
}

export function normalizePayment(raw = {}) {
  return {
    ...raw,
    id: raw.id ?? raw._id,
    date: raw.paymentDate ?? raw.createdAt,
    amount: num(raw.amount),
    status: lower(raw.status) === 'cancelled' ? 'Cancelled' : 'Paid',
  }
}

function normalizeItems(items = []) {
  return (Array.isArray(items) ? items : []).map((item) => {
    const qty = num(item.quantity ?? item.qty)
    const price = num(item.price)
    const taxPct = num(item.taxPct ?? item.taxRate)
    const lineTotal = item.lineTotal ?? item.total ?? item.amount
    return {
      ...item,
      productId: item.productId ?? item.product?._id ?? item.product?.id,
      name: item.name ?? item.product?.name ?? '',
      code: item.code ?? item.product?.code ?? '',
      qty,
      quantity: qty,
      price,
      taxPct,
      lineTotal: lineTotal === undefined
        ? qty * price * (1 + taxPct / 100)
        : num(lineTotal),
    }
  })
}

export function normalizeSale(raw = {}) {
  const id = raw.id ?? raw._id
  const paid = raw.paid ?? raw.paidAmount ?? raw.advance ?? raw.advanceAmount
  const total = raw.total ?? raw.totalAmount ?? raw.grandTotal
  const due = raw.due ?? raw.dueAmount
  return {
    ...raw,
    id,
    number: raw.number ?? raw.documentNumber ?? raw.invoiceNumber ?? id,
    date: raw.saleDate ?? raw.date ?? raw.createdAt,
    saleDate: raw.saleDate ?? raw.date ?? raw.createdAt,
    customerId: raw.customerId ?? raw.customer?._id ?? raw.customer?.id,
    customerName: raw.customerSnapshot?.name ?? raw.customerName ?? raw.customer?.name ?? '',
    items: normalizeItems(raw.items),
    subtotal: num(raw.subtotal ?? raw.subTotal),
    discount: num(raw.discount),
    taxTotal: num(raw.taxTotal ?? raw.tax),
    grossTotal: num(raw.grossTotal ?? total),
    subsidyRate: num(raw.subsidyRate),
    subsidyAmount: num(raw.subsidyAmount),
    total: num(total),
    advance: num(raw.advance ?? raw.advanceAmount ?? paid),
    paid: num(paid),
    due: due === undefined
      ? Math.max(0, num(total) - num(paid))
      : num(due),
  }
}

export function normalizePurchase(raw = {}) {
  const id = raw.id ?? raw._id
  const paid = raw.paid ?? raw.paidAmount ?? raw.advance ?? raw.advanceAmount
  const total = raw.total ?? raw.totalAmount ?? raw.grandTotal
  const due = raw.due ?? raw.dueAmount
  return {
    ...raw,
    id,
    number: raw.number ?? raw.documentNumber ?? raw.invoiceNumber ?? id,
    date: raw.purchaseDate ?? raw.date ?? raw.createdAt,
    purchaseDate: raw.purchaseDate ?? raw.date ?? raw.createdAt,
    vendorId: raw.vendorId ?? raw.vendor?._id ?? raw.vendor?.id,
    vendorName: raw.vendorSnapshot?.name ?? raw.vendorName ?? raw.vendor?.name ?? '',
    items: normalizeItems(raw.items),
    subtotal: num(raw.subtotal ?? raw.subTotal),
    discount: num(raw.discount),
    taxTotal: num(raw.taxTotal ?? raw.tax),
    total: num(total),
    advance: num(raw.advance ?? raw.advanceAmount ?? paid),
    paid: num(paid),
    due: due === undefined
      ? Math.max(0, num(total) - num(paid))
      : num(due),
  }
}

export function normalizeOrder(raw = {}) {
  const id = raw.id ?? raw._id
  const paid = raw.paid ?? raw.paidAmount ?? raw.advance ?? raw.advanceAmount
  const total = raw.total ?? raw.totalAmount ?? raw.grandTotal
  const due = raw.due ?? raw.dueAmount
  return {
    ...raw,
    id,
    number: raw.number ?? raw.documentNumber ?? raw.orderNumber ?? id,
    customerId: raw.customerId ?? raw.customer?._id ?? raw.customer?.id,
    vendorId: raw.vendorId ?? raw.vendor?._id ?? raw.vendor?.id,
    orderDate: raw.orderDate ?? raw.date ?? raw.createdAt,
    items: normalizeItems(raw.items),
    subtotal: num(raw.subtotal ?? raw.subTotal),
    discount: num(raw.discount),
    taxTotal: num(raw.taxTotal ?? raw.tax),
    grossTotal: num(raw.grossTotal ?? total),
    subsidyRate: num(raw.subsidyRate),
    subsidyAmount: num(raw.subsidyAmount),
    total: num(total),
    advance: num(raw.advance ?? raw.advanceAmount ?? paid),
    paid: num(paid),
    due: due === undefined
      ? Math.max(0, num(total) - num(paid))
      : num(due),
    status: lower(raw.status),
    fulfilledQty: num(raw.fulfilledQty ?? raw.fulfilledQuantity),
    fulfilledQuantity: num(raw.fulfilledQuantity ?? raw.fulfilledQty),
    receivedQty: num(raw.receivedQty ?? raw.receivedQuantity),
    receivedQuantity: num(raw.receivedQuantity ?? raw.receivedQty),
  }
}

export function normalizeTransaction(raw = {}) {
  return {
    ...raw,
    id: raw.id ?? raw._id,
    date: raw.date ?? raw.createdAt,
    transactionNumber: raw.transactionNumber ?? raw.number ?? raw.id,
    amount: num(raw.amount),
    debit: num(raw.debit),
    credit: num(raw.credit),
    balance: num(raw.balance),
    type: raw.type ?? 'other',
  }
}

export function normalizeNotification(raw = {}) {
  return {
    ...raw,
    id: raw.id ?? raw._id,
    title: raw.title ?? raw.subject ?? raw.type ?? 'Notification',
    body: raw.message ?? raw.body ?? '',
    read: Boolean(raw.read ?? raw.isRead),
    createdAt: raw.createdAt ?? raw.date ?? raw.created_at,
  }
}

export { num }
