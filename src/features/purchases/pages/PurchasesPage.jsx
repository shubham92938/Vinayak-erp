import { FileDown, FileSpreadsheet, Plus, RefreshCw, Eye } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../../components/ui'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasExportPermission, hasModulePermission } from '../../../core/accessControl'
import { downloadCsv, errorMessage } from '../../../core/api/firmApi'
import useFirmQuery from '../../../hooks/useFirmQuery'
import { listPurchasesRemote } from '../services/purchaseApiService'
import { formatMoney, formatDate } from '../utils/purchaseUtils'
import { RecordedTable } from '../../../components/recorded'
import '../styles/purchases.css'

const EMPTY_FILTERS = { search: '', dateFilter: 'all' }

export default function PurchasesPage() {
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canCreate = hasModulePermission(currentUser, 'Purchases', 'create')
  const canExport = hasExportPermission(currentUser)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const fetchPurchases = useCallback((firmId) => listPurchasesRemote(firmId, { search: filters.search }), [filters.search])
  const { data: allPurchases = [], loading, error, refresh } = useFirmQuery(fetchPurchases, [filters.search], { initialData: [] })

  const purchases = useMemo(() => allPurchases.filter((purchase) => {
    if (filters.dateFilter === 'all') return true
    const date = new Date(purchase.purchaseDate)
    const now = new Date()
    if (filters.dateFilter === 'today') return date.toISOString().slice(0, 10) === now.toISOString().slice(0, 10)
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
  }), [allPurchases, filters.dateFilter])

  const exportCsv = async () => {
    if (!canExport || !currentFirmId) return
    try {
      await downloadCsv(currentFirmId, 'exports/purchases.csv', {}, 'purchases.csv')
    } catch (cause) {
      console.error(errorMessage(cause, 'Unable to export purchases'))
    }
  }

  const columns = [
    { key: 'number', label: 'S.No', width: '52px', render: (purchase) => purchase.number },
    { key: 'vendorName', label: 'Seller', minWidth: '170px' },
    { key: 'purchaseDate', label: 'Date', width: '84px', render: (purchase) => formatDate(purchase.purchaseDate) },
    { key: 'total', label: 'Total Bill Amount', width: '110px', align: 'right', render: (purchase) => formatMoney(purchase.total) },
    { key: 'paid', label: 'Total Paid Amount', width: '105px', align: 'right', render: (purchase) => formatMoney(purchase.paid ?? 0) },
    { key: 'due', label: 'Total Due Amount', width: '105px', align: 'right', render: (purchase) => formatMoney(purchase.due ?? 0) },
    { key: 'paymentMode', label: 'Payment Mode', width: '85px', render: (purchase) => purchase.paymentMode ?? '—' },
    { key: 'action', label: 'Action', width: '55px', align: 'center', render: (purchase) => <button type="button" className="recorded-row-actions__button" onClick={() => navigate(`${currentFirmId ? `/firms/${currentFirmId}/workspace` : ''}/purchases/${purchase.id}`)} aria-label={`View ${purchase.number}`} title="View"><Eye size={13} /></button> },
  ]

  return (
    <div className="purchases-page">
      <header className="recorded-page-header">
        <h1>Purchases</h1>
        <div className="recorded-page-header__actions">
          <button type="button" className="recorded-icon-button" onClick={exportCsv} disabled={!canExport} title="Export CSV" aria-label="Export CSV"><FileDown size={14} /></button>
          <button type="button" className="recorded-icon-button" onClick={exportCsv} disabled={!canExport} title="Export spreadsheet" aria-label="Export spreadsheet"><FileSpreadsheet size={14} /></button>
          {canCreate && <Button size="sm" leadingIcon={<Plus size={14} />} onClick={() => navigate(`${currentFirmId ? `/firms/${currentFirmId}/workspace` : ''}/purchase-orders/new`)}>Create Purchase</Button>}
          <button type="button" className="recorded-icon-button" onClick={refresh} disabled={loading} title="Refresh purchases" aria-label="Refresh purchases"><RefreshCw size={14} /></button>
        </div>
      </header>
      {error && <div className="purchases-load-error" role="alert">Could not load purchases: {errorMessage(error)}</div>}
      {loading && <div className="purchases-loading" role="status">Loading purchases…</div>}
      <RecordedTable
        rows={purchases}
        columns={columns}
        getRowId={(purchase) => purchase.id}
        initialPageSize={10}
        pageSizeOptions={[5, 10, 15, 25]}
        search={filters.search}
        onSearchChange={(search) => setFilters((current) => ({ ...current, search }))}
        searchPlaceholder="Search orders or purchases"
        searchLabel="Search purchases"
        filters={(
          <label><span>Date Filter:</span><select value={filters.dateFilter} onChange={(event) => setFilters((current) => ({ ...current, dateFilter: event.target.value }))}><option value="all">All Dates</option><option value="today">Today</option><option value="month">This Month</option></select></label>
        )}
        emptyMessage="No purchases found."
        ariaLabel="Purchases"
        minWidth={790}
      />
    </div>
  )
}
