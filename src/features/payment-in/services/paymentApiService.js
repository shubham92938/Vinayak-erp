import {
  createPaymentInRemote,
  listPaymentsInRemote,
} from '../../../core/api/financeApi'
import { normalizePayment } from '../../../core/api/normalizers'

// Compatibility exports for customer-history and older non-workspace callers.
// Firm pages use the shared finance API so list envelopes and pagination are
// handled consistently across payment screens.
export { createPaymentInRemote, listPaymentsInRemote }

export function normalizePaymentIn(rawPayment) {
  return normalizePayment(rawPayment)
}
