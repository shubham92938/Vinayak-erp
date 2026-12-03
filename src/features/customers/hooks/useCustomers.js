import { useCallback, useEffect, useMemo, useState } from 'react'
import { createCustomer as createLocalCustomer, getCustomers as getLocalCustomers, saveCustomer as saveLocalCustomer, deleteCustomer as deleteLocalCustomer } from '../../../core/store'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { canAccessRecord, enforceCreateFirmId, filterRecordsForUser, getDataPermission } from '../../../core/accessControl'
import {
  createCustomerRemote,
  deleteCustomerRemote,
  listCustomers,
  updateCustomerRemote,
} from '../services/customerApiService'

const initialFilters = { query: '', customerType: 'all', status: 'all', fromDate: '', toDate: '' }

export default function useCustomers() {
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const [customersSnapshot, setCustomersSnapshot] = useState(() => currentFirmId ? [] : getLocalCustomers())
  const [loading, setLoading] = useState(Boolean(currentFirmId))
  const [error, setError] = useState(null)
  const [filters, setFilters] = useState(initialFilters)

  const canViewAllCustomers = getDataPermission(currentUser, 'Customers', 'view', 'all')
  const customerFirmScope = currentUser?.role === 'super_admin' || canViewAllCustomers ? null : currentFirmId

  const refresh = useCallback(async () => {
    if (!currentFirmId) {
      setCustomersSnapshot(getLocalCustomers())
      setError(null)
      setLoading(false)
      return getLocalCustomers()
    }

    setLoading(true)
    try {
      const customers = await listCustomers(currentFirmId)
      setCustomersSnapshot(customers)
      setError(null)
      return customers
    } catch (cause) {
      setCustomersSnapshot([])
      setError(cause)
      return []
    } finally {
      setLoading(false)
    }
  }, [currentFirmId])

  useEffect(() => {
    // The hook synchronizes its snapshot with the selected firm/API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh()
  }, [refresh])

  const visibleCustomers = useMemo(() => {
    const scopedCustomers = filterRecordsForUser(
      customersSnapshot,
      currentUser,
      'Customers',
      'view',
      customerFirmScope,
    )
    const { query, customerType, status, fromDate, toDate } = filters
    const q = String(query ?? '').trim().toLocaleLowerCase()

    return scopedCustomers.filter((customer) => {
      if (q) {
        const haystack = [customer.name, customer.phone, customer.address, customer.customerType]
          .join(' ')
          .toLocaleLowerCase()
        if (!haystack.includes(q)) return false
      }
      if (customerType !== 'all' && customer.customerType !== customerType) return false
      if (status !== 'all' && customer.status !== status) return false
      if (fromDate && String(customer.createdAt).slice(0, 10) < fromDate) return false
      if (toDate && String(customer.createdAt).slice(0, 10) > toDate) return false
      return true
    })
  }, [customersSnapshot, currentUser, customerFirmScope, filters])

  const save = useCallback(async (customerId, customerData) => {
    const existing = customersSnapshot.find((customer) => customer.id === customerId)
    if (!existing || !canAccessRecord(currentUser, existing, 'Customers', 'edit')) return null

    const customer = currentFirmId
      ? await updateCustomerRemote(currentFirmId, customerId, customerData, existing)
      : saveLocalCustomer(customerId, { ...customerData, firmId: existing.firmId })
    if (customer) {
      setCustomersSnapshot((current) => current.map((entry) => entry.id === customerId ? customer : entry))
    }
    return customer
  }, [currentFirmId, currentUser, customersSnapshot])

  const create = useCallback(async (customerData) => {
    const firmId = enforceCreateFirmId(currentUser, customerData.firmId ?? currentFirmId, 'Customers')
    if (!firmId || !canAccessRecord(currentUser, { firmId }, 'Customers', 'create')) return null

    const customer = currentFirmId
      ? await createCustomerRemote(currentFirmId, customerData)
      : createLocalCustomer({ ...customerData, firmId })
    if (customer) setCustomersSnapshot((current) => [customer, ...current])
    return customer
  }, [currentFirmId, currentUser])

  const remove = useCallback(async (customerId) => {
    const existing = customersSnapshot.find((customer) => customer.id === customerId)
    if (!existing || !canAccessRecord(currentUser, existing, 'Customers', 'delete')) return null

    if (currentFirmId) await deleteCustomerRemote(currentFirmId, customerId)
    else deleteLocalCustomer(customerId)
    setCustomersSnapshot((current) => current.filter((customer) => customer.id !== customerId))
    return customerId
  }, [currentFirmId, currentUser, customersSnapshot])

  const updateFilters = useCallback((patch) => {
    setFilters((current) => ({ ...current, ...(typeof patch === 'function' ? patch(current) : patch) }))
  }, [])

  return {
    customers: visibleCustomers,
    allCustomers: customersSnapshot,
    filters,
    setFilters: updateFilters,
    refresh,
    loading,
    error,
    createCustomer: create,
    saveCustomer: save,
    deleteCustomer: remove,
  }
}
