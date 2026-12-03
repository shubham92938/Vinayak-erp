import { Plus, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { errorMessage } from '../../../core/api/firmApi'
import useSalesOrders from '../hooks/useSalesOrders'
import SalesOrderTable from '../components/SalesOrderTable'
import '../styles/salesOrders.css'

const EMPTY_FILTERS = { search: '', paymentMode: 'all', saleType: 'all', buyerType: 'all', fromDate: '', toDate: '' }

export default function SalesOrdersPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const routePrefix = location.pathname.startsWith('/firms/') && currentFirmId
    ? `/firms/${currentFirmId}/workspace`
    : ''
  const isRecordedOrdersRoute = location.pathname.endsWith('/orders')
  const canCreate = hasModulePermission(currentUser, 'Sales Orders', 'create')
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const { orders, loading, error, refresh } = useSalesOrders(filters)

  return (
    <div className={['sales-orders-page', isRecordedOrdersRoute && 'sales-orders-page--recorded'].filter(Boolean).join(' ')}>
      <header className="recorded-page-header">
        <h1>Sales Orders</h1>
        <div className="recorded-page-header__actions">
          {canCreate && <button type="button" className="recorded-icon-button" onClick={() => navigate(`${routePrefix}/orders/create`)} aria-label="Create sales order" title="Create sales order"><Plus size={16} /></button>}
          <button type="button" className="recorded-icon-button" onClick={refresh} disabled={loading} title="Refresh sales orders" aria-label="Refresh sales orders"><RefreshCw size={14} /></button>
        </div>
      </header>
      {error && <div className="sales-orders-load-error" role="alert">Could not load sales orders: {errorMessage(error)}</div>}
      {loading && <div className="sales-orders-loading" role="status">Loading sales orders…</div>}

      <SalesOrderTable
        orders={orders}
        filters={filters}
        onFiltersChange={setFilters}
        onRowView={(id) => navigate(`${routePrefix}/sales-orders/${id}`)}
      />
    </div>
  )
}
