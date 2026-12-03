import { useEffect } from 'react'
import { Navigate, Outlet, useLocation, useParams } from 'react-router-dom'
import {
  canAccessFirm,
  canAccessUsers,
  canViewFirmDetails,
  hasModulePermission,
} from '../core/accessControl'
import { useAuth, useFirmContext } from '../context/hooks'
import MainLayout from '../layouts/MainLayout/MainLayout'

export function ProtectedRoute({ children }) {
  const { authReady, isAuthenticated } = useAuth()
  const location = useLocation()

  if (!authReady) {
    return (
      <div className="route-loading" role="status" aria-live="polite">
        <span className="route-loading__spinner" aria-hidden="true" />
        <span className="route-loading__label">Restoring your session…</span>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return children ?? <Outlet />
}

function deniedState(location, firmId) {
  return {
    accessDenied: true,
    message: firmId
      ? 'You do not have permission to access that firm.'
      : 'Choose a firm before opening the workspace.',
    from: location.pathname,
  }
}

export function WorkspaceRoute() {
  const { currentUser } = useAuth()
  const { firmId } = useParams()
  const { accessibleFirms, currentFirmId, selectFirm } = useFirmContext()
  const location = useLocation()
  const firm = accessibleFirms.find((entry) => String(entry.id) === String(firmId))
  const isAllowed = Boolean(currentUser && firm && firm.status !== 'inactive' && canAccessFirm(currentUser, firmId))

  useEffect(() => {
    if (isAllowed && currentFirmId !== firmId) selectFirm(firmId)
  }, [currentFirmId, firmId, isAllowed, selectFirm])

  if (!currentUser) return <Navigate to="/login" replace />
  if (!isAllowed) {
    return <Navigate to="/home" replace state={deniedState(location, firmId)} />
  }
  if (currentFirmId !== firmId) {
    return (
      <div className="route-loading" role="status" aria-live="polite">
        <span className="route-loading__spinner" aria-hidden="true" />
        <span className="route-loading__label">Opening workspace…</span>
      </div>
    )
  }

  return <MainLayout />
}

export function FirmProfileRoute() {
  const { currentUser } = useAuth()
  const { firmId } = useParams()
  const { accessibleFirms, currentFirmId, selectFirm } = useFirmContext()
  const location = useLocation()
  const firm = accessibleFirms.find((entry) => String(entry.id) === String(firmId))
  const isAllowed = Boolean(currentUser && firm && canViewFirmDetails(currentUser, firmId))

  useEffect(() => {
    if (isAllowed && currentFirmId !== firmId) selectFirm(firmId)
  }, [currentFirmId, firmId, isAllowed, selectFirm])

  if (!currentUser) return <Navigate to="/login" replace />
  if (!isAllowed) {
    return <Navigate to="/home" replace state={deniedState(location, firmId)} />
  }
  if (currentFirmId !== firmId) {
    return (
      <div className="route-loading" role="status" aria-live="polite">
        <span className="route-loading__spinner" aria-hidden="true" />
        <span className="route-loading__label">Opening firm profile…</span>
      </div>
    )
  }

  return <MainLayout />
}

export function LegacyWorkspaceRoute() {
  const { currentUser } = useAuth()
  const { currentFirmId, accessibleFirms, selectFirm } = useFirmContext()
  const location = useLocation()
  const fallbackFirm = accessibleFirms[0] ?? null

  useEffect(() => {
    if (currentUser && !currentFirmId && fallbackFirm) {
      selectFirm(fallbackFirm.id)
    }
  }, [currentFirmId, currentUser, fallbackFirm, selectFirm])

  if (!currentUser) return <Navigate to="/login" replace />
  if (!currentFirmId && fallbackFirm) {
    return (
      <div className="route-loading" role="status" aria-live="polite">
        <span className="route-loading__spinner" aria-hidden="true" />
        <span className="route-loading__label">Opening {fallbackFirm.name} workspace…</span>
      </div>
    )
  }
  if (!currentFirmId || !canAccessFirm(currentUser, currentFirmId)) {
    return <Navigate to="/home" replace state={deniedState(location, currentFirmId)} />
  }

  return <MainLayout />
}

export function SuperAdminRoute({ children }) {
  const { currentUser } = useAuth()
  const location = useLocation()

  if (!canAccessUsers(currentUser)) {
    return (
      <Navigate
        to="/home"
        replace
        state={{
          accessDenied: true,
          message: 'Only Super Admin can access Users and Permissions.',
          from: location.pathname,
        }}
      />
    )
  }

  return children
}

export function ModuleGuard({ moduleId, children }) {
  const { currentUser } = useAuth()
  const location = useLocation()

  if (!hasModulePermission(currentUser, moduleId, 'view')) {
    return (
      <Navigate
        to="/home"
        replace
        state={{
          accessDenied: true,
          message: `You do not have view permission for ${moduleId}.`,
          from: location.pathname,
        }}
      />
    )
  }

  return children
}
