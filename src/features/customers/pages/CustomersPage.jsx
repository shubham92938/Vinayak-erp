import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button, ConfirmDialog, useToast } from '../../../components/ui'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasExportPermission, hasModulePermission } from '../../../core/accessControl'
import { downloadCsv, errorMessage } from '../../../core/api/firmApi'
import useCustomers from '../hooks/useCustomers'
import CustomerTable from '../components/CustomerTable'
import CustomerForm from '../components/CustomerForm'
import '../styles/customers.css'

export default function CustomersPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const {
    customers,
    allCustomers,
    filters,
    setFilters,
    saveCustomer,
    deleteCustomer: deleteCustomerHook,
    refresh,
    loading,
    error,
  } = useCustomers()
  const canCreateCustomers = hasModulePermission(currentUser, 'Customers', 'create')
  const canEditCustomers = hasModulePermission(currentUser, 'Customers', 'edit')
  const canDeleteCustomers = hasModulePermission(currentUser, 'Customers', 'delete')
  const canExportCustomers = hasExportPermission(currentUser)
  const routePrefix = location.pathname.startsWith('/firms/') && currentFirmId
    ? `/firms/${currentFirmId}/workspace`
    : ''
  const [showAdd, setShowAdd] = useState(false)
  const [confirmState, setConfirmState] = useState(null)

  const kpis = {
    total: customers.length,
    big: customers.filter((customer) => customer.customerType === 'Big Farmer').length,
    small: customers.filter((customer) => customer.customerType === 'Small Farmer').length,
    active: customers.filter((customer) => String(customer.status).toLowerCase() === 'active').length,
  }

  const clearFilters = () => setFilters({ query: '', customerType: 'all', status: 'all', fromDate: '', toDate: '' })

  const handleDelete = async (customerId) => {
    if (!canDeleteCustomers) return
    try {
      const deleted = await deleteCustomerHook(customerId)
      if (deleted) toast.success('Customer deleted')
    } catch (cause) {
      toast.error(cause?.message ?? 'Could not delete customer')
    }
  }

  const handleStatus = async (customerId, status) => {
    if (!canEditCustomers) return
    try {
      const updated = await saveCustomer(customerId, { status })
      if (updated) toast.success(status === 'active' ? 'Customer activated' : 'Customer deactivated')
    } catch (cause) {
      toast.error(cause?.message ?? 'Could not update customer')
    }
  }

  const exportCsv = async () => {
    if (!currentFirmId || !canExportCustomers) return
    try {
      await downloadCsv(currentFirmId, 'exports/customers.csv', {}, 'customers.csv')
    } catch (cause) {
      toast.error(errorMessage(cause, 'Unable to export customers'))
    }
  }

  return (
    <div className="customers-page">
      <header className="customers-header">
        <div className="customers-header__top">
          <div className="customers-header__text">
            <p className="customers-header__eyebrow"><span aria-hidden="true">#</span> Customers</p>
            <h1 className="customers-header__title">Customer Management</h1>
            <p className="customers-header__description">Keep only the farmer details needed for sales and subsidy calculation.</p>
          </div>
          <div className="customers-header__actions">
            <Button variant="secondary" onClick={exportCsv} disabled={!canExportCustomers || loading}>Export CSV</Button>
            {canCreateCustomers && <Button size="sm" onClick={() => setShowAdd(true)}>Add Customer</Button>}
          </div>
        </div>

        <div className="customers-kpi-grid">
          <KpiCard label="Total Customers" value={kpis.total} />
          <KpiCard label="Big Farmers · 55%" value={kpis.big} />
          <KpiCard label="Small Farmers · 45%" value={kpis.small} />
          <KpiCard label="Active Customers" value={kpis.active} />
        </div>
      </header>

      {error && <div className="customers-load-error" role="alert">Could not load customers: {errorMessage(error)}</div>}
      {loading && <div className="customers-loading" role="status">Loading customers…</div>}

      <CustomerTable
        customers={customers}
        filters={filters}
        onFiltersChange={setFilters}
        onClearFilters={clearFilters}
        onRowView={(id) => navigate(`${routePrefix}/customers/${id}`)}
        onRowEdit={canEditCustomers ? (id) => navigate(`${routePrefix}/customers/${id}`) : () => {}}
        onRowDelete={canDeleteCustomers ? (id) => setConfirmState({ type: 'delete', customer: allCustomers.find((entry) => entry.id === id) }) : () => {}}
        onRowActivate={canEditCustomers ? (id) => handleStatus(id, 'active') : () => {}}
        onRowDeactivate={canEditCustomers ? (id) => handleStatus(id, 'inactive') : () => {}}
        canEdit={canEditCustomers}
        canDelete={canDeleteCustomers}
        canExport={canExportCustomers}
        onExport={exportCsv}
      />

      {showAdd && (
        <CustomerForm
          onClose={() => setShowAdd(false)}
          onSave={() => refresh()}
        />
      )}

      <ConfirmDialog
        open={confirmState?.type === 'delete'}
        onClose={() => setConfirmState(null)}
        onConfirm={async () => {
          if (confirmState?.customer) await handleDelete(confirmState.customer.id)
          setConfirmState(null)
        }}
        title="Delete customer?"
        description={`${confirmState?.customer?.name ?? ''} will be removed from the customer list. Sales history is kept for reporting.`}
        confirmLabel="Delete Customer"
        cancelLabel="Cancel"
        tone="danger"
      />
    </div>
  )
}

function KpiCard({ label, value }) {
  return (
    <div className="customers-kpi-card">
      <div className="customers-kpi-card__label">{label}</div>
      <div className="customers-kpi-card__value">{value}</div>
    </div>
  )
}
