import {
  getDefaultAccessPolicy,
  getDefaultDataPermissions,
  getDefaultFirmPermissions,
} from '../features/users/data/rolePermissions'

export const FIRM_PERMISSION_KEYS = [
  'viewFirmDetails',
  'editFirmDetails',
  'createFirms',
  'editAllFirms',
  'manageAllFirms',
]

export const DATA_SCOPE_ACTIONS = ['view', 'create', 'edit', 'delete', 'export', 'approve']

export function isSuperAdmin(user) {
  return user?.role === 'super_admin'
}

// Workspace members are intentionally single-firm users. A member's firmId is
// the ownership boundary for every module; only Super Admin can move between
// firms or use cross-firm administration screens.
export function isFirmMember(user) {
  return Boolean(user) && !isSuperAdmin(user)
}

export function canAccessUsers(user) {
  return Boolean(user && user.status !== 'inactive' && isSuperAdmin(user))
}

function sameFirmId(left, right) {
  return left !== null
    && left !== undefined
    && right !== null
    && right !== undefined
    && String(left) === String(right)
}

function getModulePermissions(user, moduleId) {
  return user?.permissions?.[moduleId] ?? {}
}

function getModuleAliases(moduleId) {
  if (moduleId === 'Users & Permissions') return ['Users', 'Users & Permissions']
  if (moduleId === 'Users') return ['Users', 'Users & Permissions']
  if (moduleId === 'Firms') return ['Firms']
  return [moduleId]
}

export function hasModulePermission(user, moduleId, action = 'view') {
  if (!user || user.status === 'inactive') return false
  if (moduleId === 'Users' || moduleId === 'Users & Permissions') {
    return canAccessUsers(user)
  }
  if (isSuperAdmin(user)) return true

  return getModuleAliases(moduleId).some((id) => Boolean(getModulePermissions(user, id)[action]))
}

function getPolicyValue(policy, key) {
  if (!policy) return undefined
  if (typeof policy[key] === 'boolean') return policy[key]
  return undefined
}

export function hasFirmPermission(user, permission) {
  if (!user || user.status === 'inactive') return false
  if (isSuperAdmin(user)) return true

  const explicit = getPolicyValue(user.firmPermissions, permission)
  if (explicit !== undefined) return explicit

  return Boolean(getDefaultFirmPermissions(user.role)[permission])
}

export function getDataPermission(user, moduleId, action, scope = 'own') {
  if (!user || user.status === 'inactive') return false
  if (isSuperAdmin(user)) return true
  if (scope === 'all') return false

  const modulePermissions =
    user.dataPermissions?.[moduleId] ??
    user.dataPermissions?.[getModuleAliases(moduleId).find((id) => user.dataPermissions?.[id])] ??
    getDefaultDataPermissions(user.role)[moduleId] ??
    {}
  const scopeKey = `${action}${scope === 'all' ? 'All' : 'Own'}`

  if (typeof modulePermissions[scopeKey] === 'boolean') {
    return modulePermissions[scopeKey]
  }

  return scope === 'own' && hasModulePermission(user, moduleId, action)
}

export function canAccessFirm(user, firmId) {
  if (!user || !firmId || user.status === 'inactive') return false
  if (isSuperAdmin(user)) return true
  return sameFirmId(user.firmId, firmId)
}

export function canViewFirmDetails(user, firmId) {
  return canAccessFirm(user, firmId) && hasFirmPermission(user, 'viewFirmDetails')
}

export function canEditFirm(user, firmId) {
  if (!canAccessFirm(user, firmId)) return false
  if (isSuperAdmin(user)) return true
  return hasFirmPermission(user, 'editFirmDetails')
}

export function canCreateFirm(user) {
  return isSuperAdmin(user) && hasFirmPermission(user, 'createFirms')
}

export function canManageAllFirms(user) {
  return isSuperAdmin(user) && hasFirmPermission(user, 'manageAllFirms')
}

export function getAccessibleFirms(user, firms = []) {
  if (!user || user.status === 'inactive') return []
  if (isSuperAdmin(user)) return firms

  // Do not expose a second firm's summary, switcher option, or profile to a
  // member even when an old permission payload contains broad firmAccessIds.
  return firms.filter((firm) => {
    const firmId = firm.id ?? firm.firmId
    return sameFirmId(firmId, user.firmId) && hasFirmPermission(user, 'viewFirmDetails')
  })
}

export function getAccessibleFirmIds(user, firms = []) {
  return getAccessibleFirms(user, firms).map((firm) => firm.id ?? firm.firmId)
}

export function hasExportPermission(user, moduleId = 'Reports') {
  return getDataPermission(user, moduleId, 'export', 'all')
}

export function canAccessRecord(user, record, moduleId, action = 'view') {
  const firmId = record?.firmId
  if (!hasModulePermission(user, moduleId, action)) return false
  // Global records such as the Super Admin profile are never visible to a
  // firm-scoped user, but remain manageable by another Super Admin.
  if (!firmId) return isSuperAdmin(user)

  if (isSuperAdmin(user) || sameFirmId(user.firmId, firmId)) {
    return getDataPermission(user, moduleId, action, 'own')
  }

  // Firm members never receive a cross-firm fallback. The backend request and
  // this client-side guard therefore agree on one ownership boundary.
  return false
}

export function filterRecordsForUser(
  records,
  user,
  moduleId,
  action = 'view',
  selectedFirmId = null,
) {
  return records.filter((record) => {
    if (selectedFirmId && !sameFirmId(record.firmId, selectedFirmId)) return false
    return canAccessRecord(user, record, moduleId, action)
  })
}

export function resolveAuthorizedFirmId(user, requestedFirmId, moduleId = null, action = 'view') {
  if (!user || user.status === 'inactive') return null
  const targetFirmId = requestedFirmId ?? user.firmId
  if (isSuperAdmin(user)) return targetFirmId ?? null
  if (!targetFirmId) return null
  if (sameFirmId(targetFirmId, user.firmId)) return user.firmId
  return moduleId && canAccessRecord(user, { firmId: targetFirmId }, moduleId, action)
    ? targetFirmId
    : null
}

export function enforceCreateFirmId(user, requestedFirmId, moduleId = null) {
  if (!user || user.status === 'inactive') return null
  const targetFirmId = requestedFirmId ?? user.firmId
  if (isSuperAdmin(user)) return targetFirmId ?? null
  if (!targetFirmId || sameFirmId(targetFirmId, user.firmId)) return user.firmId ?? null

  // Keep the signature module-aware for existing callers, but do not allow a
  // member's requested URL or form payload to move ownership to another firm.
  return moduleId && canAccessRecord(user, { firmId: targetFirmId }, moduleId, 'create')
    ? targetFirmId
    : user.firmId ?? null
}

export function getUserAccessPolicy(user) {
  if (!user) return getDefaultAccessPolicy('viewer')
  return {
    modules: user.permissions ?? getDefaultAccessPolicy(user.role).modules,
    firmPermissions:
      user.firmPermissions ?? getDefaultAccessPolicy(user.role).firmPermissions,
    dataPermissions:
      user.dataPermissions ?? getDefaultAccessPolicy(user.role).dataPermissions,
    firmAccessIds: [...(user.firmAccessIds ?? [])],
  }
}
