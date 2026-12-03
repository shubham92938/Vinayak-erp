import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient'

let listPromise = null

function normalizeFirm(rawFirm) {
  const source = rawFirm ?? {}
  const id = source.id ?? source._id ?? null
  const name = source.name ?? 'Firm'
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  const initials = parts.length > 1
    ? `${parts[0][0]}${parts.at(-1)[0]}`.toUpperCase()
    : String(parts[0] ?? 'F').slice(0, 2).toUpperCase()

  return {
    ...source,
    id,
    firmId: id,
    code: source.code ?? '',
    initials: source.initials ?? initials,
    businessType: source.businessType ?? source.entity ?? '',
    entity: source.entity ?? source.businessType ?? '',
    city: source.city ?? source.location ?? '',
    location: source.location ?? source.city ?? '',
    pinCode: source.pinCode ?? source.pincode ?? '',
    pincode: source.pincode ?? source.pinCode ?? '',
    gstNumber: source.gstNumber ?? source.gstin ?? '',
    gstin: source.gstin ?? source.gstNumber ?? '',
    panNumber: source.panNumber ?? source.pan ?? '',
    status: source.status ?? 'active',
  }
}

function toFirmInput(firmData = {}) {
  const input = {
    name: String(firmData.name ?? '').trim(),
    code: String(firmData.code ?? firmData.firmCode ?? firmData.firmId ?? '').trim().toUpperCase(),
    legalName: String(firmData.legalName ?? firmData.name ?? '').trim(),
    entity: String(firmData.entity ?? firmData.businessType ?? 'Proprietorship').trim(),
    businessType: String(firmData.businessType ?? firmData.entity ?? '').trim(),
    address: String(firmData.address ?? '').trim(),
    city: String(firmData.city ?? firmData.location ?? '').trim(),
    state: String(firmData.state ?? '').trim(),
    pincode: String(firmData.pincode ?? firmData.pinCode ?? '').trim(),
    gstin: String(firmData.gstin ?? firmData.gstNumber ?? '').trim().toUpperCase(),
    phone: String(firmData.phone ?? '').trim(),
    email: String(firmData.email ?? '').trim().toLowerCase(),
    status: firmData.status ?? 'active',
  }

  if (firmData.financialYear !== undefined) input.financialYear = firmData.financialYear
  if (firmData.settings !== undefined) input.settings = firmData.settings
  if (firmData.numberingSettings !== undefined) input.numberingSettings = firmData.numberingSettings

  return input
}

export async function listFirms() {
  if (listPromise) return listPromise

  listPromise = apiGet('/me/firms')
    .then(({ data }) => {
      const rows = Array.isArray(data) ? data : data?.items
      return (Array.isArray(rows) ? rows : []).map(normalizeFirm)
    })
    .finally(() => {
      listPromise = null
    })

  return listPromise
}

export async function getFirm(firmId) {
  const result = await apiGet(`/firms/${encodeURIComponent(firmId)}`)
  return normalizeFirm(result.data)
}

export async function createFirm(firmData) {
  const result = await apiPost('/firms', toFirmInput(firmData))
  return normalizeFirm(result.data)
}

export async function updateFirm(firmId, firmData) {
  const result = await apiPatch(`/firms/${encodeURIComponent(firmId)}`, toFirmInput(firmData))
  return normalizeFirm(result.data)
}

export async function patchFirm(firmId, partial = {}) {
  const result = await apiPatch(`/firms/${encodeURIComponent(firmId)}`, partial)
  return normalizeFirm(result.data)
}

export async function deleteFirm(firmId) {
  await apiDelete(`/firms/${encodeURIComponent(firmId)}`)
  return firmId
}

export async function createFirmWithAdmin(firmData, adminData) {
  const firm = await createFirm(firmData)

  try {
    const result = await apiPost(`/firms/${encodeURIComponent(firm.id)}/users`, {
      name: String(adminData?.name ?? '').trim(),
      email: String(adminData?.email ?? '').trim().toLowerCase(),
      password: adminData?.password,
      role: 'firm_admin',
      status: 'active',
    })
    return {
      firm,
      admin: result.data,
    }
  } catch (cause) {
    try {
      await deleteFirm(firm.id)
    } catch {
      // The original error is more useful to the form. The backend may still
      // need the created firm cleaned up by an administrator if this rollback
      // request also fails.
    }
    throw cause
  }
}

export function normalizeFirmForUi(firm) {
  return normalizeFirm(firm)
}

export function toFirmPayload(firmData) {
  return toFirmInput(firmData)
}
