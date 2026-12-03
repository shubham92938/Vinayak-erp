import { listAll } from '../../../core/api/firmApi'
import { normalizeAccount, normalizeTransaction } from '../../../core/api/normalizers'

export { normalizeTransaction }

export function listTransactionsRemote(firmId, params = {}) {
  return listAll(firmId, 'transactions', params, { normalize: normalizeTransaction })
}

export function listAccountsRemote(firmId, params = {}) {
  return listAll(firmId, 'accounts', params, { normalize: normalizeAccount })
}
