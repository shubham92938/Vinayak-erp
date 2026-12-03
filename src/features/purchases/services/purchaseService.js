export {
  cancelPurchaseRemote as cancelPurchase,
  createPurchaseRemote as createPurchase,
  deletePurchaseRemote as deletePurchase,
  getPurchaseRemote as getPurchaseById,
  listPurchasesRemote as getPurchases,
  recordPurchasePaymentRemote as recordPurchasePayment,
  updatePurchaseRemote as updatePurchase,
} from './purchaseApiService'

export const PURCHASE_STATUSES = [
  { value: 'all', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'partially paid', label: 'Partially Paid' },
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
]
