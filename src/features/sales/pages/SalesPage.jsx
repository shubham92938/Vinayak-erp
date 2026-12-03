import { FileDown, FileSpreadsheet, Plus, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useFirmContext, useAuth } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { cancelSale as cancelLocalSale } from '../../../core/salesStore'
import { ConfirmDialog, useToast } from '../../../components/ui'
import { downloadCsv } from '../../../utils/csv'
import useSales from '../hooks/useSales'
import SalesTable, { SALES_CSV_COLUMNS, saleCsvRows } from '../components/SalesTable'
import '../styles/sales.css'

const EMPTY_FILTERS = { search: '', paymentMode: 'all', buyerType: 'all', dateFilter: 'all' }

export default function SalesPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canCreateSales = hasModulePermission(currentUser, 'Sales', 'create')
  const canCancelSales = hasModulePermission(currentUser, 'Sales', 'edit')
  const canExportSales = hasModulePermission(currentUser, 'Sales', 'export')
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [confirmState, setConfirmState] = useState(null)
  const { sales, loading, error, refresh, cancel } = useSales(filters)
  const routePrefix = location.pathname.startsWith('/firms/') && currentFirmId
    ? `/firms/${currentFirmId}/workspace`
    : ''

  const updateFilters = (patch) => setFilters((current) => ({ ...current, ...(typeof patch === 'function' ? patch(current) : patch) }))

  const exportCsv = () => {
    if (!canExportSales) return
    downloadCsv({ filename: 'vinayak-sales.csv', columns: SALES_CSV_COLUMNS, rows: saleCsvRows(sales) })
  }

  const handleCancel = async () => {
    if (!canCancelSales || !confirmState) return
    try {
      const result = currentFirmId
        ? await cancel(confirmState.id)
        : cancelLocalSale(confirmState.id)
      if (result) {
        toast.success('Sale cancelled')
        refresh()
      }
    } catch (cause) {
      toast.error(cause?.message ?? 'Could not cancel sale')
    }
    setConfirmState(null)
  }

  return (
    <div className="sales-page">
      <header className="recorded-page-header">
        <div>
          <h1>Sales</h1>
          <p className="recorded-page-header__description">Sales after farmer subsidy, payments, and due amounts.</p>
        </div>
        <div className="recorded-page-header__actions">
          <button type="button" className="recorded-icon-button" onClick={exportCsv} disabled={!canExportSales} title="Export CSV" aria-label="Export CSV"><FileDown size={14} /></button>
          <button type="button" className="recorded-icon-button" onClick={exportCsv} disabled={!canExportSales} title="Export spreadsheet" aria-label="Export spreadsheet"><FileSpreadsheet size={14} /></button>
          {canCreateSales && <button type="button" className="recorded-icon-button" onClick={() => navigate(`${routePrefix}/orders/create?source=sales`)} title="Create sale" aria-label="Create sale"><Plus size={16} /></button>}
          <button type="button" className="recorded-icon-button" onClick={refresh} title="Refresh sales" aria-label="Refresh sales"><RefreshCw size={14} /></button>
        </div>
      </header>

      {error && <div className="sales-load-error" role="alert">Could not load sales: {error.message}</div>}
      {loading && <div className="sales-loading" role="status">Loading sales…</div>}

      <SalesTable
        sales={sales}
        filters={filters}
        onFiltersChange={updateFilters}
        onRowView={(id) => navigate(`${routePrefix}/orders/details/${id}`)}
        onRowCancel={(id) => setConfirmState({ id })}
        onRowPrint={(id) => navigate(`${routePrefix}/orders/details/${id}/download`)}
        onDownloadCsv={exportCsv}
        canCancel={canCancelSales}
        canExport={canExportSales}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={handleCancel}
        title="Cancel sale?"
        description="This will mark the selected sale as cancelled and restore the outstanding balance according to the accounting rules."
        confirmLabel="Cancel Sale"
        cancelLabel="Keep Sale"
        tone="danger"
      />
    </div>
  )
}
