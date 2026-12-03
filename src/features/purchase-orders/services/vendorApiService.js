import { apiGet } from '../../../core/apiClient'

function encode(value) {
  return encodeURIComponent(value)
}

export function normalizeVendor(rawVendor) {
  const raw = rawVendor ?? {}
  return {
    ...raw,
    id: raw.id ?? raw._id,
    code: raw.code ?? '',
    name: raw.name ?? '',
    phone: raw.phone ?? '',
    address: raw.address ?? '',
    status: String(raw.status ?? 'active').toLowerCase() === 'inactive' ? 'Inactive' : 'Active',
  }
}

export async function listVendorsRemote(firmId, params = {}) {
  const query = new URLSearchParams({ page: '1', pageSize: '200', ...params })
  const result = await apiGet(`/firms/${encode(firmId)}/vendors?${query.toString()}`)
  return (Array.isArray(result.data) ? result.data : []).map(normalizeVendor)
}
