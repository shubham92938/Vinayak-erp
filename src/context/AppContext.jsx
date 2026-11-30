import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as authService from '../core/authService'
import { getFirms, subscribeToFirms } from '../core/firmStore'
import { getAccessibleFirms } from '../core/accessControl'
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
  const [currentFirmId, setCurrentFirmId] = useState(null)
  const [firms, setFirms] = useState(() => getFirms())
  const [firmVersion, setFirmVersion] = useState(0)
  const [userVersion, setUserVersion] = useState(0)

  const clearSessionState = useCallback(() => {
    setCurrentUser(null)
    setSessionFirms(null)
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
    setCurrentFirmId(null)
    setActiveFirmId(null)
    setUserVersion((value) => value + 1)
  }, [])

  useEffect(() => {
    let isMounted = true

    authService.restoreSession()
      .then((session) => {
        if (isMounted) applySession(session)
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
  }, [applySession, clearSessionState])

  const accessibleFirms = useMemo(() => {
    if (!currentUser) return []
    if (sessionFirms === null) return getAccessibleFirms(currentUser, firms)

    const localFirmsById = new Map(firms.map((firm) => [firm.id ?? firm.firmId, firm]))
    return sessionFirms.map((firm) => mergeSessionFirm(firm, localFirmsById.get(firm.id)))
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
    return session.user
  }, [applySession])

  const register = useCallback(async (registration) => {
    const session = await authService.register(registration)
    applySession(session)
    return session.user
  }, [applySession])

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
