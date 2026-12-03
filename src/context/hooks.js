import { useContext } from 'react'
import { AppContext } from './context'
import { ThemeContext } from './themeContext'

export function useAppContext() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useAppContext must be used within AppProvider')
  return context
}

export function useAuth() {
  const {
    currentUser,
    authReady,
    isAuthenticated,
    login,
    register,
    updateProfile,
    updatePassword,
    logout,
  } = useAppContext()
  return {
    currentUser,
    authReady,
    isAuthenticated,
    login,
    register,
    updateProfile,
    updatePassword,
    logout,
  }
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used within ThemeProvider')
  return context
}

export function useFirmContext() {
  const {
    accessibleFirms,
    liveFirmAccess,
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
  } = useAppContext()
  return {
    // Keep the convenience alias scoped too; consumers should never receive
    // the local seed catalog as a shortcut around firm authorization.
    firms: accessibleFirms,
    accessibleFirms,
    liveFirmAccess,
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
  }
}
