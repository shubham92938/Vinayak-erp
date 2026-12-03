import { createOne, deleteOne, getOne, getPath, listAll, updateOne } from '../../../core/api/firmApi'
import { normalizeCustomer as normalizeBaseCustomer } from '../../../core/api/normalizers'
import { decodeFarmerProfile, encodeFarmerProfile, normalizeFarmerType, normalizeLandArea } from '../../../core/farmerSubsidy'

function createInternalCustomerCode(name = '') {
  const initials = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 8) || 'CUSTOMER'
  return `${initials}-${Date.now().toString(36).slice(-6).toUpperCase()}`.slice(0, 30)
}

export function normalizeCustomer(rawCustomer) {
  const raw = normalizeBaseCustomer(rawCustomer)
  const profile = decodeFarmerProfile(raw.notes)
  const customerType = normalizeFarmerType(raw.customerType ?? raw.farmerType ?? raw.type)
  return {
    ...raw,
    status: String(raw.status).toLowerCase() === 'inactive' ? 'inactive' : 'active',
    customerType,
    farmerType: customerType,
    landAreaHectares: normalizeLandArea(raw.landAreaHectares ?? raw.hectares ?? profile.landAreaHectares),
    subsidyRate: raw.subsidyRate ?? (customerType === 'Big Farmer' ? 55 : 45),
    currentBalance: Number(raw.currentBalance ?? raw.openingBalance ?? 0),
    notes: profile.userNotes,
  }
}

function toCustomerInput(data = {}, existing = null) {
  const name = String(data.name ?? existing?.name ?? '').trim()
  const customerType = normalizeFarmerType(data.customerType ?? data.farmerType ?? existing?.customerType)
  const notes = String(data.notes ?? existing?.notes ?? '').trim()
  const landAreaHectares = normalizeLandArea(data.landAreaHectares ?? existing?.landAreaHectares)
  const body = {
    code: String(data.code ?? existing?.code ?? createInternalCustomerCode(name)).trim().toUpperCase(),
    name,
    customerType,
    phone: String(data.phone ?? existing?.phone ?? '').trim(),
    email: String(data.email ?? existing?.email ?? '').trim().toLowerCase(),
    address: String(data.address ?? existing?.address ?? '').trim(),
    city: String(data.city ?? existing?.city ?? '').trim(),
    state: String(data.state ?? existing?.state ?? '').trim(),
    pincode: String(data.pincode ?? existing?.pincode ?? '').trim(),
    gstin: String(data.gstin ?? existing?.gstin ?? '').trim().toUpperCase(),
    status: String(data.status ?? existing?.status ?? 'active').toLowerCase(),
    notes: encodeFarmerProfile({ landAreaHectares, userNotes: notes }),
  }
  if (!existing || data.openingBalance !== undefined) body.openingBalance = Number(data.openingBalance ?? 0)
  if (!existing || data.creditLimit !== undefined) body.creditLimit = Number(data.creditLimit ?? 0)
  return body
}

export async function listCustomers(firmId, params = {}) {
  return listAll(firmId, 'customers', params, { normalize: normalizeCustomer })
}

export async function getCustomer(firmId, customerId) {
  return getOne(firmId, 'customers', customerId, normalizeCustomer)
}

export async function createCustomerRemote(firmId, customerData) {
  return createOne(firmId, 'customers', toCustomerInput(customerData), normalizeCustomer)
}

export async function updateCustomerRemote(firmId, customerId, customerData, existing = null) {
  return updateOne(firmId, 'customers', customerId, toCustomerInput(customerData, existing), normalizeCustomer)
}

export async function deleteCustomerRemote(firmId, customerId) {
  return deleteOne(firmId, 'customers', customerId)
}

export async function getCustomerBalance(firmId, customerId) {
  const result = await getPath(firmId, `customers/${customerId}/balance`)
  return result.data
}

export async function getCustomerHistory(firmId, customerId) {
  const result = await getPath(firmId, `customers/${customerId}/history`, { page: 1, pageSize: 200 })
  const rows = Array.isArray(result.data) ? result.data : result.data?.items
  return Array.isArray(rows) ? rows : []
}
