import { useCallback, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Button, Card, CardBody } from '../../../components/ui'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { errorMessage } from '../../../core/api/firmApi'
import { upsertResourceItem } from '../../../core/firmResources'
import useFirmQuery from '../../../hooks/useFirmQuery'
import { getCustomer } from '../services/customerApiService'
import { formatMoney } from '../utils/customerUtils'
import CustomerDetailsCard from '../components/CustomerDetailsCard'
import CustomerSalesHistory from '../components/CustomerSalesHistory'
import CustomerPaymentHistory from '../components/CustomerPaymentHistory'
import CustomerActivity from '../components/CustomerActivity'
import CustomerForm from '../components/CustomerForm'
import '../styles/customers.css'

const TABS = ['Overview', 'Sales History', 'Payment History', 'Activity']

export default function CustomerDetailsPage({ customerId: providedCustomerId }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const { customerId: routeCustomerId } = useParams()
  const customerId = providedCustomerId ?? routeCustomerId
  const [tab, setTab] = useState('Overview')
  const [showEdit, setShowEdit] = useState(false)
  const canEdit = hasModulePermission(currentUser, 'Customers', 'edit')
  const routePrefix = location.pathname.startsWith('/firms/') && currentFirmId
    ? `/firms/${currentFirmId}/workspace`
    : ''
  const fetchCustomer = useCallback((firmId) => getCustomer(firmId, customerId), [customerId])
  const {
    data: customer,
    loading,
    error,
    refresh,
    setData,
  } = useFirmQuery(fetchCustomer, [customerId], { initialData: null })

  if (loading) {
    return <div className="customers-page"><p className="customers-loading">Loading customer…</p></div>
  }

  if (!customer) {
    return (
      <div className="customers-page">
        <p className="customers-empty">{errorMessage(error, 'Customer not found.')}</p>
        <Button variant="secondary" onClick={() => navigate(`${routePrefix}/customers`)}>Back to Customers</Button>
      </div>
    )
  }

  return (
    <div className="customers-page">
      <header className="customers-header">
        <div className="customers-header__top">
          <div className="customers-header__text">
            <p className="customers-header__eyebrow"><span aria-hidden="true">#</span> Customer Details</p>
            <h1 className="customers-header__title">{customer.name}</h1>
            <p className="customers-header__description">{customer.customerType} · Outstanding: {formatMoney(customer.currentBalance ?? customer.openingBalance)}</p>
          </div>
          <div className="customers-header__actions">
            {canEdit && <Button variant="secondary" onClick={() => setShowEdit(true)}>Edit customer</Button>}
            <Button variant="secondary" onClick={() => navigate(`${routePrefix}/customers`)}>Back to Customers</Button>
          </div>
        </div>

        <div className="customers-tabs" role="tablist">
          {TABS.map((tabName) => (
            <button
              key={tabName}
              type="button"
              role="tab"
              aria-selected={tab === tabName}
              className={['customers-tab', tab === tabName && 'customers-tab--active'].filter(Boolean).join(' ')}
              onClick={() => setTab(tabName)}
            >
              {tabName}
            </button>
          ))}
        </div>
      </header>

      {tab === 'Overview' && (
        <Card className="customers-details-card">
          <CardBody>
            <CustomerDetailsCard customer={customer}>
              <div className="customers-overview-extra">
                <h3>Sales Summary</h3>
                <div className="customers-money-grid">
                  <Stat label="Outstanding Balance" value={formatMoney(customer.currentBalance ?? customer.openingBalance)} />
                  <Stat label="Default Subsidy" value={`${customer.customerType === 'Big Farmer' ? 55 : 45}%`} />
                </div>
              </div>
            </CustomerDetailsCard>
          </CardBody>
        </Card>
      )}

      {tab === 'Sales History' && <CustomerSalesHistory customerId={customer.id} />}
      {tab === 'Payment History' && <CustomerPaymentHistory customerId={customer.id} />}
      {tab === 'Activity' && <CustomerActivity customerId={customer.id} />}

      {showEdit && (
        <CustomerForm
          customer={customer}
          onClose={() => setShowEdit(false)}
          onSave={(updated) => {
            setData(updated)
            upsertResourceItem('customers', updated, currentFirmId)
            refresh()
          }}
        />
      )}
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div className="customers-stat">
      <span className="customers-stat__label">{label}</span>
      <span className="customers-stat__value mono">{value}</span>
    </div>
  )
}
