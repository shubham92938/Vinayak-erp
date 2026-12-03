import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAppContext, useFirmContext } from '../../../context/hooks'
import {
  canAccessFirm,
  canAccessRecord,
  getUserAccessPolicy,
  hasModulePermission,
} from '../../../core/accessControl'
import * as userApiService from '../services/userApiService'
import { filterUsers, getActivityForUser } from '../utils/userUtils'

const initialFilters = { search: '', firmId: 'all', role: 'all', status: 'all' }

function canSeeUser(currentUser, user) {
  if (!currentUser || !user) return false
  if (currentUser.role === 'super_admin') return true
  return canAccessRecord(currentUser, user, 'Users & Permissions', 'view')
}

function constrainAccessPolicy(currentUser, accessPolicy = {}) {
  if (currentUser?.role === 'super_admin') return accessPolicy

  const actorPolicy = getUserAccessPolicy(currentUser)
  const requestedModules = accessPolicy.modules ?? {}
  const requestedFirmPermissions = accessPolicy.firmPermissions ?? {}
  const requestedDataPermissions = accessPolicy.dataPermissions ?? {}

  const modules = Object.fromEntries(
    Object.entries(requestedModules).map(([moduleId, modulePermissions]) => [
      moduleId,
      Object.fromEntries(
        Object.entries(modulePermissions ?? {}).map(([permission, checked]) => [
          permission,
          Boolean(checked && actorPolicy.modules?.[moduleId]?.[permission]),
        ]),
      ),
    ]),
  )
  const firmPermissions = Object.fromEntries(
    Object.entries(requestedFirmPermissions).map(([permission, checked]) => [
      permission,
      Boolean(checked && actorPolicy.firmPermissions?.[permission]),
    ]),
  )
  const dataPermissions = Object.fromEntries(
    Object.entries(requestedDataPermissions).map(([moduleId, scopePermissions]) => [
      moduleId,
      Object.fromEntries(
        Object.entries(scopePermissions ?? {}).map(([permission, checked]) => [
          permission,
          Boolean(checked && actorPolicy.dataPermissions?.[moduleId]?.[permission]),
        ]),
      ),
    ]),
  )
  const firmAccessIds = (accessPolicy.firmAccessIds ?? []).filter((firmId) =>
    canAccessFirm(currentUser, firmId),
  )

  return { modules, firmPermissions, dataPermissions, firmAccessIds }
}

export function useUsers() {
  const { currentUser, userVersion } = useAppContext()
  const { currentFirmId, accessibleFirms } = useFirmContext()
  const [allUsers, setAllUsers] = useState([])
  const [filters, setFilters] = useState(initialFilters)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const refresh = useCallback(async () => {
    if (!currentFirmId || !currentUser) {
      setAllUsers([])
      return []
    }

    setLoading(true)
    try {
      const users = await userApiService.listFirmUsers(currentFirmId)
      setAllUsers(users)
      setError(null)
      return users
    } catch (cause) {
      setError(cause)
      return []
    } finally {
      setLoading(false)
    }
  }, [currentFirmId, currentUser])

  useEffect(() => {
    // The request synchronizes this view with the active backend firm.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh()
  }, [refresh, userVersion])

  const scopedUsers = useMemo(
    () => allUsers.filter((user) => canSeeUser(currentUser, user)),
    [allUsers, currentUser],
  )
  const visibleUsers = filterUsers(scopedUsers, filters, accessibleFirms)

  const replaceUser = (updated) => {
    if (!updated) return null
    setAllUsers((current) => current.some((user) => user.id === updated.id)
      ? current.map((user) => user.id === updated.id ? updated : user)
      : [updated, ...current])
    setError(null)
    return updated
  }

  const saveUser = async (userId, userData) => {
    const existing = allUsers.find((user) => user.id === userId)
    const canEdit = currentUser?.role === 'super_admin'
      || canAccessRecord(currentUser, existing, 'Users & Permissions', 'edit')
    if (!currentFirmId || !canSeeUser(currentUser, existing) || !canEdit || !hasModulePermission(currentUser, 'Users & Permissions', 'edit')) return null
    if (currentUser.role !== 'super_admin' && (existing.role === 'super_admin' || userData.role === 'super_admin')) return null

    const nextData = currentUser.role === 'super_admin'
      ? userData
      : { ...userData, firmId: currentUser.firmId }
    const updated = await userApiService.updateFirmUser(currentFirmId, userId, nextData)
    return replaceUser(updated)
  }

  const createUser = async (userData) => {
    if (!currentFirmId || !hasModulePermission(currentUser, 'Users & Permissions', 'create')) return null
    if (currentUser.role !== 'super_admin' && userData.role === 'super_admin') return null
    const nextData = currentUser.role === 'super_admin'
      ? userData
      : { ...userData, firmId: currentUser.firmId }
    const user = await userApiService.createFirmUser(currentFirmId, nextData)
    return replaceUser(user)
  }

  const deleteUser = async (userId) => {
    const existing = allUsers.find((user) => user.id === userId)
    const canDelete = currentUser?.role === 'super_admin'
      || canAccessRecord(currentUser, existing, 'Users & Permissions', 'delete')
    if (!currentFirmId || !canSeeUser(currentUser, existing) || !canDelete || !hasModulePermission(currentUser, 'Users & Permissions', 'delete')) return null
    await userApiService.deleteFirmUser(currentFirmId, userId)
    setAllUsers((current) => current.filter((user) => user.id !== userId))
    setError(null)
    return userId
  }

  const toggleUserStatus = async (userId) => {
    const existing = allUsers.find((user) => user.id === userId)
    const canEdit = currentUser?.role === 'super_admin'
      || canAccessRecord(currentUser, existing, 'Users & Permissions', 'edit')
    if (!currentFirmId || !canSeeUser(currentUser, existing) || !canEdit || !hasModulePermission(currentUser, 'Users & Permissions', 'edit')) return null
    const updated = await userApiService.updateFirmUserStatus(
      currentFirmId,
      userId,
      existing.status === 'active' ? 'inactive' : 'active',
    )
    return replaceUser(updated)
  }

  const saveRolePermissions = async (userId, modulePermissions, accessPolicy) => {
    const existing = allUsers.find((user) => user.id === userId)
    const canEdit = currentUser?.role === 'super_admin'
      || canAccessRecord(currentUser, existing, 'Users & Permissions', 'edit')
    if (!currentFirmId || !canSeeUser(currentUser, existing) || !canEdit || !hasModulePermission(currentUser, 'Users & Permissions', 'edit')) return null

    const constrainedPolicy = constrainAccessPolicy(currentUser, accessPolicy)
    const updated = await userApiService.updateFirmUserPermissions(currentFirmId, userId, {
      ...existing,
      permissions: modulePermissions,
      firmPermissions: constrainedPolicy.firmPermissions,
      dataPermissions: constrainedPolicy.dataPermissions,
      firmAccessIds: constrainedPolicy.firmAccessIds,
    })
    return replaceUser(updated)
  }

  const getVisibleUserById = (userId) => {
    const user = allUsers.find((entry) => entry.id === userId)
    return canSeeUser(currentUser, user) ? user : null
  }

  return {
    users: visibleUsers,
    allUsers: scopedUsers,
    filters,
    setFilters,
    loading,
    error,
    refresh,
    saveUser,
    createUser,
    deleteUser,
    toggleUserStatus,
    saveRolePermissions,
    getUserById: getVisibleUserById,
    getActivityForUser,
  }
}
