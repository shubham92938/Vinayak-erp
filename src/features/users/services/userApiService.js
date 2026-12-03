import { apiDelete, apiGet, apiPatch, apiPost } from '../../../core/apiClient'
import { normalizeUser } from '../../../core/authService'

const FIRM_PERMISSION_STRINGS = {
  viewFirmDetails: 'Firms:view:all',
  editFirmDetails: 'Firms:edit:all',
  createFirms: 'Firms:create:all',
  editAllFirms: 'Firms:edit:all',
}

function encode(value) {
  return encodeURIComponent(value)
}

function permissionScope(moduleId, action, dataPermissions) {
  const moduleData = dataPermissions?.[moduleId] ?? {}
  if (moduleData[`${action}All`]) return 'all'
  return moduleData[`${action}Own`] ? 'own' : 'own'
}

export function toPermissionStrings(permissions = {}, dataPermissions = {}) {
  const output = []
  Object.entries(permissions ?? {}).forEach(([moduleId, modulePermissions]) => {
    Object.entries(modulePermissions ?? {}).forEach(([action, checked]) => {
      if (!checked) return
      output.push(`${moduleId}:${action}:${permissionScope(moduleId, action, dataPermissions)}`)
    })
  })
  return [...new Set(output)]
}

function toFirmPermissionStrings(firmPermissions = {}, firmId = null) {
  if (firmId && Array.isArray(firmPermissions[firmId])) {
    return [...firmPermissions[firmId]]
  }

  return Object.entries(FIRM_PERMISSION_STRINGS)
    .filter(([key]) => Boolean(firmPermissions?.[key]))
    .map(([, permission]) => permission)
}

function normalizeRecord(rawUser) {
  return normalizeUser(rawUser)
}

export async function listFirmUsers(firmId) {
  const result = await apiGet(`/firms/${encode(firmId)}/users`)
  const rows = Array.isArray(result.data) ? result.data : result.data?.items
  return (Array.isArray(rows) ? rows : []).map(normalizeRecord)
}

export async function createFirmUser(firmId, userData) {
  const role = userData.role ?? 'viewer'
  const result = await apiPost(`/firms/${encode(firmId)}/users`, {
    name: String(userData.name ?? '').trim(),
    email: String(userData.email ?? '').trim().toLowerCase(),
    password: userData.password ?? 'demo123',
    role,
    status: userData.status ?? 'active',
    firmAccessIds: role === 'super_admin'
      ? ['*']
      : [...new Set([firmId, ...(userData.firmAccessIds ?? [])])],
    permissions: toPermissionStrings(userData.permissions, userData.dataPermissions),
  })
  return normalizeRecord(result.data)
}

export async function updateFirmUser(firmId, userId, userData) {
  const result = await apiPatch(`/firms/${encode(firmId)}/users/${encode(userId)}`, {
    name: userData.name,
    email: userData.email,
    role: userData.role,
    status: userData.status,
    firmAccessIds: userData.role === 'super_admin'
      ? ['*']
      : [...new Set([firmId, ...(userData.firmAccessIds ?? [])])],
    permissions: toPermissionStrings(userData.permissions, userData.dataPermissions),
  })
  return normalizeRecord(result.data)
}

export async function updateFirmUserStatus(firmId, userId, status) {
  const result = await apiPatch(`/firms/${encode(firmId)}/users/${encode(userId)}/status`, { status })
  return normalizeRecord(result.data)
}

export async function updateFirmUserPermissions(firmId, userId, userData) {
  const permissions = toPermissionStrings(userData.permissions, userData.dataPermissions)
  const accessResult = await apiPatch(`/firms/${encode(firmId)}/users/${encode(userId)}`, {
    firmAccessIds: userData.role === 'super_admin'
      ? ['*']
      : [...new Set([firmId, ...(userData.firmAccessIds ?? [])])],
    permissions,
  })
  const result = await apiPatch(`/firms/${encode(firmId)}/users/${encode(userId)}/permissions`, {
    permissions,
    firmPermissions: {
      [firmId]: toFirmPermissionStrings(userData.firmPermissions, firmId),
    },
  })
  return normalizeRecord(result.data ?? accessResult.data)
}

export async function deleteFirmUser(firmId, userId) {
  await apiDelete(`/firms/${encode(firmId)}/users/${encode(userId)}`)
  return userId
}
