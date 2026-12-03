import { useCallback, useMemo, useState } from 'react'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { canAccessRecord } from '../../../core/accessControl'
import { removeResourceItem, upsertResourceItem } from '../../../core/firmResources'
import useFirmResource from '../../../hooks/useFirmResource'
import {
  createCustomerRemote,
  deleteCustomerRemote,
  updateCustomerRemote,
} from '../services/customerApiService'

const initialFilters = {
  query: '',
  customerType: 'all',
  status: 'all',
  fromDate: '',
  toDate: '',
}

export default function useCustomers() {
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const {
    items: allCustomers,
    loading,
    error,
    refresh,
  } = useFirmResource('customers')
  const [filters, setFilters] = useState(initialFilters)

  const customers = useMemo(() => {
    const { query, customerType, status, fromDate, toDate } = filters
    const search = String(query ?? '').trim().toLocaleLowerCase()
    return allCustomers.filter((customer) => {
      if (search && ![customer.name, customer.code, customer.phone, customer.address, customer.customerType]
        .join(' ').toLocaleLowerCase().includes(search)) return false
      if (customerType !== 'all' && customer.customerType !== customerType) return false
      if (status !== 'all' && String(customer.status).toLowerCase() !== String(status).toLowerCase()) return false
      if (fromDate && String(customer.createdAt ?? '').slice(0, 10) < fromDate) return false
      if (toDate && String(customer.createdAt ?? '').slice(0, 10) > toDate) return false
      return true
    })
  }, [allCustomers, filters])

  const save = useCallback(async (customerId, data) => {
    const existing = allCustomers.find((customer) => customer.id === customerId)
    if (!currentFirmId || !existing || !canAccessRecord(currentUser, existing, 'Customers', 'edit')) return null
    const updated = await updateCustomerRemote(currentFirmId, customerId, data, existing)
    upsertResourceItem('customers', updated, currentFirmId)
    return updated
  }, [allCustomers, currentFirmId, currentUser])

  const create = useCallback(async (data) => {
    if (!currentFirmId || !canAccessRecord(currentUser, { firmId: currentFirmId }, 'Customers', 'create')) return null
    const created = await createCustomerRemote(currentFirmId, data)
    upsertResourceItem('customers', created, currentFirmId)
    return created
  }, [currentFirmId, currentUser])

  const remove = useCallback(async (customerId) => {
    const existing = allCustomers.find((customer) => customer.id === customerId)
    if (!currentFirmId || !existing || !canAccessRecord(currentUser, existing, 'Customers', 'delete')) return null
    await deleteCustomerRemote(currentFirmId, customerId)
    removeResourceItem('customers', customerId, currentFirmId)
    return customerId
  }, [allCustomers, currentFirmId, currentUser])

  const updateFilters = useCallback((patch) => {
    setFilters((current) => ({
      ...current,
      ...(typeof patch === 'function' ? patch(current) : patch),
    }))
  }, [])

  return {
    customers,
    allCustomers,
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
