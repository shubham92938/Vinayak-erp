import { Eye, FileDown, Printer, Trash2 } from 'lucide-react'
import { RecordedTable } from '../../../components/recorded'
import { normalizeFarmerType } from '../../../core/farmerSubsidy'
import { formatMoney, formatRecordedDate } from './saleUtils'

function statusClass(status) {
  return String(status ?? 'pending').toLowerCase().replaceAll(' ', '-')
}

export default function SalesTable({
  sales,
  filters,
  onFiltersChange,
  onRowView,
  onRowCancel,
  onRowPrint,
  onDownloadCsv,
  canCancel = true,
  canExport = true,
}) {
  const columns = [
    { key: 'serial', label: 'S.NO. ↕', width: '68px', align: 'center', render: (_sale, index) => index + 1 },
    { key: 'number', label: 'ORDER NUMBER ↕', width: '122px' },
    { key: 'documentNumber', label: 'INVOICE/CHALLAN ↕', width: '145px', render: (sale) => sale.documentNumber || sale.type || '—' },
    { key: 'date', label: 'DATE ↕', width: '96px', render: (sale) => formatRecordedDate(sale.date) },
    { key: 'customerName', label: 'BUYER ↕', minWidth: '180px' },
    { key: 'farmerType', label: 'FARMER TYPE ↕', width: '130px', render: (sale) => normalizeFarmerType(sale.farmerType ?? sale.buyerType) },
    { key: 'subtotal', label: 'PRODUCT SUBTOTAL ↕', width: '135px', align: 'right', render: (sale) => formatMoney(sale.subtotal) },
    { key: 'taxTotal', label: 'TAX ↕', width: '105px', align: 'right', render: (sale) => formatMoney(sale.taxTotal) },
    { key: 'subsidyRate', label: 'SUBSIDY ↕', width: '95px', align: 'right', render: (sale) => `${sale.subsidyRate ?? 0}% · ${formatMoney(sale.subsidyAmount)}` },
    { key: 'grossTotal', label: 'GROSS BILL ↕', width: '130px', align: 'right', render: (sale) => formatMoney(sale.grossTotal) },
    { key: 'total', label: 'CUSTOMER PAYABLE ↕', width: '145px', align: 'right', render: (sale) => formatMoney(sale.total) },
    { key: 'paid', label: 'ADVANCE PAID ↕', width: '125px', align: 'right', render: (sale) => formatMoney(sale.paid) },
    { key: 'due', label: 'TOTAL DUE ↕', width: '120px', align: 'right', render: (sale) => formatMoney(sale.due ?? 0) },
    { key: 'payment', label: 'PAYMENT MODE ↕', width: '125px', render: (sale) => sale.paymentMode ?? 'N/A' },
    { key: 'status', label: 'STATUS ↕', width: '92px', align: 'center', render: (sale) => <span className={`recorded-status recorded-status--${statusClass(sale.status)}`}>{sale.status ?? '—'}</span> },
    {
      key: 'actions',
      label: 'ACTION',
      width: '132px',
      align: 'center',
      render: (sale) => (
        <span className="recorded-row-actions">
          <button type="button" className="recorded-row-actions__button" onClick={() => onRowView(sale.id)} aria-label={`View ${sale.number}`} title="View"><Eye size={13} /></button>
          {canCancel && <button type="button" className="recorded-row-actions__button recorded-row-actions__button--danger" onClick={() => onRowCancel(sale.id)} aria-label={`Cancel ${sale.number}`} title="Cancel"><Trash2 size={13} /></button>}
          {onRowPrint && <button type="button" className="recorded-row-actions__button recorded-row-actions__button--print" onClick={() => onRowPrint(sale.id)} aria-label={`Print ${sale.number}`} title="Print"><Printer size={13} /></button>}
        </span>
      ),
    },
  ]

  const dateMatches = (sale) => {
    if (filters.dateFilter === 'all') return true
    const date = new Date(sale.date)
    const now = new Date()
    if (filters.dateFilter === 'today') return date.toISOString().slice(0, 10) === now.toISOString().slice(0, 10)
    if (filters.dateFilter === 'month') return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
    return true
  }

  return (
    <RecordedTable
      className="sales-recorded-table"
      rows={sales}
      columns={columns}
      getRowId={(sale) => sale.id}
      initialPageSize={10}
      pageSizeOptions={[5, 10, 15, 25]}
      search={filters.search}
      onSearchChange={(search) => onFiltersChange({ search })}
      searchPlaceholder="Search orders, farmers or invoices..."
      searchLabel="Search sales"
      searchTitle="Search"
      filters={(
        <>
          <label><span>Payment Mode</span><select value={filters.paymentMode} onChange={(event) => onFiltersChange({ paymentMode: event.target.value })}><option value="all">All payment modes</option><option>Cash</option><option>Bank Transfer</option><option>UPI / Digital Wallet</option><option>Cheque</option><option>Online</option></select></label>
          <label><span>Farmer Type</span><select value={filters.buyerType} onChange={(event) => onFiltersChange({ buyerType: event.target.value })}><option value="all">All farmer types</option><option>Big Farmer</option><option>Small Farmer</option></select></label>
          <label><span>Date Filter</span><select value={filters.dateFilter} onChange={(event) => onFiltersChange({ dateFilter: event.target.value })}><option value="all">All dates</option><option value="today">Today</option><option value="month">This month</option></select></label>
        </>
      )}
      filterRow={(sale) => {
        const farmerType = normalizeFarmerType(sale.farmerType ?? sale.buyerType)
        const paymentMode = sale.paymentMode ?? 'N/A'
        return (filters.paymentMode === 'all' || paymentMode === filters.paymentMode) &&
          (filters.buyerType === 'all' || farmerType === filters.buyerType) &&
          dateMatches(sale)
      }}
      actions={canExport ? <button type="button" className="recorded-table__export" onClick={onDownloadCsv}><FileDown size={13} /> Export</button> : null}
      emptyMessage="No sales found."
      ariaLabel="Sales"
      minWidth={1780}
    />
  )
}
