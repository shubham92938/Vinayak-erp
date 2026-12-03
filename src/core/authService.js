import {
  apiPatch,
  apiPost,
  clearAccessToken,
  refreshAccessToken,
  setAccessToken,
} from './apiClient'

let restorePromise = null

function copyPermissionMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).map(([moduleId, permissions]) => [
      moduleId,
      { ...(permissions ?? {}) },
    ]),
  )
}

function normalizePermissionStrings(permissionStrings) {
  if (!Array.isArray(permissionStrings)) return copyPermissionMap(permissionStrings)

  const permissions = {}
  const dataPermissions = {}

  permissionStrings.forEach((permission) => {
    if (typeof permission !== 'string') return
    const [moduleId, action, scope] = permission.split(':').map((part) => part.trim())
    if (!moduleId || !action) return

    permissions[moduleId] = {
      ...(permissions[moduleId] ?? {}),
      [action]: true,
    }
    dataPermissions[moduleId] = {
      ...(dataPermissions[moduleId] ?? {}),
      [`${action}Own`]: true,
      ...(scope === 'all' ? { [`${action}All`]: true } : {}),
    }
  })

  return { permissions, dataPermissions }
}

function normalizeDataPermissions(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).map(([moduleId, permissions]) => [
      moduleId,
      { ...(permissions ?? {}) },
    ]),
  )
}

function addFirmPermissionAlias(result, permission) {
  if (typeof permission !== 'string') return
  const [moduleId, action] = permission.split(':').map((part) => part.trim())
  if (moduleId !== 'Firms' || !action) return

  const aliases = {
    view: ['viewFirmDetails'],
    edit: ['editFirmDetails'],
    create: ['createFirms'],
    manage: ['manageAllFirms'],
  }
  aliases[action]?.forEach((alias) => {
    result[alias] = true
  })
}

function normalizeFirmPermissions(value, permissionStrings = []) {
  const normalized = {}
  const safePermissionStrings = Array.isArray(permissionStrings) ? permissionStrings : []
  safePermissionStrings.forEach((permission) => addFirmPermissionAlias(normalized, permission))

  if (!value || typeof value !== 'object') return normalized

  Object.entries(value).forEach(([key, permissions]) => {
    if (typeof permissions === 'boolean') {
      normalized[key] = permissions
      return
    }

    if (Array.isArray(permissions)) {
      // Keep the backend's per-firm entries while also exposing the legacy
      // boolean aliases consumed by accessControl.js.
      normalized[key] = [...permissions]
      permissions.forEach((permission) => addFirmPermissionAlias(normalized, permission))
      return
    }

    if (permissions && typeof permissions === 'object') {
      normalized[key] = { ...permissions }
    }
  })
  return normalized
}

function normalizeFirm(firm) {
  const id = firm?.id ?? firm?._id ?? firm?.firmId ?? null
  if (!id) return null
  const name = firm.name ?? 'Firm'
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  const initials = parts.length > 1
    ? `${parts[0][0]}${parts.at(-1)[0]}`.toUpperCase()
    : String(parts[0] ?? 'F').slice(0, 2).toUpperCase()

  return {
    ...firm,
    id,
    firmId: id,
    initials: firm.initials ?? initials,
    status: firm.status ?? 'active',
  }
}

export function normalizeUser(rawUser, topLevelPermissions = null, accessibleFirms = []) {
  const source = rawUser ?? {}
  const hasSourcePermissions = Array.isArray(source.permissions)
    || Boolean(source.permissions && typeof source.permissions === 'object')
  const permissionSource = hasSourcePermissions ? source.permissions : topLevelPermissions
  const normalizedPermissions = normalizePermissionStrings(permissionSource)
  const permissions = Array.isArray(permissionSource)
    ? normalizedPermissions.permissions
    : copyPermissionMap(permissionSource)
  const dataPermissions = Array.isArray(permissionSource)
    ? normalizedPermissions.dataPermissions
    : normalizeDataPermissions(source.dataPermissions)
  const rawFirmAccessIds = Array.isArray(source.firmAccessIds) ? [...source.firmAccessIds] : []
  const accessibleFirmIds = accessibleFirms.map((firm) => firm.id).filter(Boolean)
  const firmAccessIds = rawFirmAccessIds.includes('*')
    ? [...new Set([...rawFirmAccessIds, ...accessibleFirmIds])]
    : rawFirmAccessIds

  return {
    ...source,
    id: source.id ?? source._id,
    firmId: source.firmId ?? source.firm?._id ?? source.firm?.id ?? source.firm?.firmId ?? null,
    phone: source.phone ?? '',
    profileImage: source.profileImage ?? source.avatar?.url ?? '',
    lastLogin: source.lastLogin ?? source.lastLoginAt ?? null,
    permissions,
    dataPermissions,
    firmPermissions: normalizeFirmPermissions(source.firmPermissions, permissionSource),
    firmAccessIds,
    role: source.role,
    status: source.status ?? 'active',
  }
}

export function normalizeSession(payload) {
  const source = payload ?? {}
  const accessibleFirms = (source.accessibleFirms ?? [])
    .map(normalizeFirm)
    .filter(Boolean)
  const user = normalizeUser(source.user, source.permissions, accessibleFirms)

  const sessionPermissionSource = source.permissions ?? source.user?.permissions

  return {
    ...source,
    user,
    accessibleFirms,
    permissions: Array.isArray(sessionPermissionSource)
      ? normalizePermissionStrings(sessionPermissionSource).permissions
      : copyPermissionMap(sessionPermissionSource ?? user.permissions),
  }
}

export function restoreSession() {
  if (restorePromise) return restorePromise

  restorePromise = refreshAccessToken().then((session) => normalizeSession(session))
  return restorePromise
}

export async function authenticate(email, password) {
  const result = await apiPost('/auth/login', {
    email: String(email ?? '').trim().toLowerCase(),
    password,
  })
  const session = normalizeSession(result.data)
  setAccessToken(result.data?.accessToken)
  return session
}

export async function register({ name, email, password }) {
  const result = await apiPost('/auth/register', {
    name: String(name ?? '').trim(),
    email: String(email ?? '').trim().toLowerCase(),
    password,
  })
  const session = normalizeSession(result.data)
  setAccessToken(result.data?.accessToken)
  return session
}

export async function updateProfile(_userId, profile) {
  const result = await apiPatch('/me/profile', {
    name: profile.name,
    email: profile.email,
  })
  const payload = result.data?.user ?? result.data
  return normalizeUser(payload, payload?.permissions)
}

export async function updatePassword(_userId, currentPassword, nextPassword) {
  const result = await apiPost('/auth/change-password', {
    currentPassword,
    newPassword: nextPassword,
  })
  // The backend revokes every refresh session and invalidates the current
  // access token. The user must sign in again after a successful change.
  clearAccessToken()
  return result.data
}

export async function logout() {
  try {
    await apiPost('/auth/logout', null)
  } catch {
    // A local logout must still complete if the backend is unavailable or the
    // refresh cookie has already expired.
  } finally {
    clearAccessToken()
  }
}

// Kept as a compatibility export for demo-only modules. Authentication itself
// never reads or writes browser storage in the API-backed phase.
export function getSessionUser() {
  return null
}

export function getAuthenticatedUser() {
  return null
}

export const DEMO_PASSWORD = 'demo123'
