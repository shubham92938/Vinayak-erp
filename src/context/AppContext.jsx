import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as authService from '../core/authService'
import * as firmService from '../core/firmService'
import { getFirms, subscribeToFirms } from '../core/firmStore'
import { setActiveFirmId } from '../core/firmContextStore'
import { setAuthFailureHandler } from '../core/apiClient'
import { AppContext } from './context'

function mergeSessionFirm(sessionFirm, localFirm) {
  return {
    ...(localFirm ?? {}),
    ...sessionFirm,
    id: sessionFirm.id,
    firmId: sessionFirm.id,
    initials: sessionFirm.initials ?? localFirm?.initials ?? 'F',
  }
}

export function AppProvider({ children }) {
  const navigate = useNavigate()
  const [currentUser, setCurrentUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [sessionFirms, setSessionFirms] = useState(null)
  const [firmLoadError, setFirmLoadError] = useState(null)
  const [firmLoading, setFirmLoading] = useState(false)
  const [currentFirmId, setCurrentFirmId] = useState(null)
  const [firms, setFirms] = useState(() => getFirms())
  const [firmVersion, setFirmVersion] = useState(0)
  const [userVersion, setUserVersion] = useState(0)

  const clearSessionState = useCallback(() => {
    setCurrentUser(null)
    setSessionFirms(null)
    setFirmLoadError(null)
    setCurrentFirmId(null)
    setActiveFirmId(null)
  }, [])

  useEffect(
    () =>
      subscribeToFirms(() => {
        setFirms(getFirms())
        setFirmVersion((value) => value + 1)
      }),
    [],
  )

  useEffect(() => {
    const unregister = setAuthFailureHandler(() => {
      clearSessionState()
      if (window.location.pathname !== '/login') navigate('/login', { replace: true })
    })
    return unregister
  }, [clearSessionState, navigate])

  const applySession = useCallback((session) => {
    setCurrentUser(session.user)
    setSessionFirms(session.accessibleFirms ?? [])
    setFirmLoadError(null)
    setCurrentFirmId(null)
    setActiveFirmId(null)
    setUserVersion((value) => value + 1)
  }, [])

  const refreshFirms = useCallback(async () => {
    setFirmLoading(true)
    try {
      const liveFirms = await firmService.listFirms()
      setSessionFirms(liveFirms)
      setFirmLoadError(null)
      setFirmVersion((value) => value + 1)
      return liveFirms
    } catch (error) {
      // Login/refresh already includes firm summaries. Keep those visible when
      // the optional full-firm request is unavailable, but expose the error so
      // the page can explain why a newly created/updated record is delayed.
      setFirmLoadError(error)
      return null
    } finally {
      setFirmLoading(false)
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    authService.restoreSession()
      .then(async (session) => {
        if (!isMounted) return
        applySession(session)
        await refreshFirms()
      })
      .catch(() => {
        if (isMounted) clearSessionState()
      })
      .finally(() => {
        if (isMounted) setAuthReady(true)
      })

    return () => {
      isMounted = false
    }
  }, [applySession, clearSessionState, refreshFirms])

  const accessibleFirms = useMemo(() => {
    if (!currentUser) return []
    const localFirmsById = new Map(firms.map((firm) => [firm.id ?? firm.firmId, firm]))
    return (sessionFirms ?? []).map((firm) => mergeSessionFirm(firm, localFirmsById.get(firm.id)))
  }, [currentUser, firms, sessionFirms])

  const currentFirm = useMemo(
    () => accessibleFirms.find((firm) => firm.id === currentFirmId) ?? null,
    [accessibleFirms, currentFirmId],
  )

  useEffect(() => {
    if (!currentFirmId || accessibleFirms.some((firm) => firm.id === currentFirmId)) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCurrentFirmId(null)
    setActiveFirmId(null)
  }, [accessibleFirms, currentFirmId])

  const login = useCallback(async (email, password) => {
    const session = await authService.authenticate(email, password)
    applySession(session)
    await refreshFirms()
    return session.user
  }, [applySession, refreshFirms])

  const register = useCallback(async (registration) => {
    const session = await authService.register(registration)
    applySession(session)
    await refreshFirms()
    return session.user
  }, [applySession, refreshFirms])

  const updateProfile = useCallback(async (profile) => {
    if (!currentUser?.id) throw new Error('You are not signed in')
    const updated = await authService.updateProfile(currentUser.id, profile)
    setCurrentUser(updated)
    setUserVersion((value) => value + 1)
    return updated
  }, [currentUser])

  const updatePassword = useCallback(async (currentPassword, nextPassword) => {
    if (!currentUser?.id) throw new Error('You are not signed in')
    await authService.updatePassword(currentUser.id, currentPassword, nextPassword)
    clearSessionState()
  }, [clearSessionState, currentUser])

  const logout = useCallback(async () => {
    await authService.logout()
    clearSessionState()
  }, [clearSessionState])

  const createFirmWithAdmin = useCallback(async (firmData, adminData) => {
    const result = await firmService.createFirmWithAdmin(firmData, adminData)
    setSessionFirms((current) => [
      ...(current ?? []).filter((firm) => firm.id !== result.firm.id),
      result.firm,
    ])
    setFirmLoadError(null)
    setFirmVersion((value) => value + 1)
    return result
  }, [])

  const updateFirm = useCallback(async (firmId, firmData) => {
    const updated = await firmService.updateFirm(firmId, firmData)
    setSessionFirms((current) => (current ?? []).map((firm) => (
      firm.id === updated.id ? updated : firm
    )))
    setFirmLoadError(null)
    setFirmVersion((value) => value + 1)
    return updated
  }, [])

  const patchFirm = useCallback(async (firmId, partial) => {
    const updated = await firmService.patchFirm(firmId, partial)
    setSessionFirms((current) => (current ?? []).map((firm) => (
      firm.id === updated.id ? updated : firm
    )))
    setFirmLoadError(null)
    setFirmVersion((value) => value + 1)
    return updated
  }, [])

  const deleteFirm = useCallback(async (firmId) => {
    await firmService.deleteFirm(firmId)
    setSessionFirms((current) => (current ?? []).filter((firm) => firm.id !== firmId))
    setFirmVersion((value) => value + 1)
    return firmId
  }, [])

  const selectFirm = useCallback((firmId) => {
    const nextFirmId = firmId ?? null
    if (nextFirmId && !accessibleFirms.some((firm) => firm.id === nextFirmId)) {
      return false
    }
    setCurrentFirmId(nextFirmId)
    setActiveFirmId(nextFirmId)
    return true
  }, [accessibleFirms])

  const value = useMemo(
    () => ({
      currentUser,
      authReady,
      isAuthenticated: Boolean(currentUser),
      login,
      register,
      updateProfile,
      updatePassword,
      logout,
      firms,
      accessibleFirms,
      liveFirmAccess: sessionFirms !== null,
      firmLoading,
      firmLoadError,
      createFirmWithAdmin,
      updateFirm,
      patchFirm,
      deleteFirm,
      currentFirm,
      currentFirmId,
      selectFirm,
      firmVersion,
      userVersion,
    }),
    [
      authReady,
      currentUser,
      firms,
      accessibleFirms,
      sessionFirms,
      firmLoading,
      firmLoadError,
      createFirmWithAdmin,
      updateFirm,
      patchFirm,
      deleteFirm,
      currentFirm,
      currentFirmId,
      login,
      register,
      updateProfile,
      updatePassword,
      logout,
      selectFirm,
      firmVersion,
      userVersion,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
