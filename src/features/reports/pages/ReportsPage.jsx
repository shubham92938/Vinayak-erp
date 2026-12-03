import { useCallback, useState } from 'react'
import { Button, Card, CardBody } from '../../../components/ui'
import { DataTable } from '../../../components/data-table'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasExportPermission } from '../../../core/accessControl'
import { downloadCsv, errorMessage } from '../../../core/api/firmApi'
import { getReportRemote } from '../../../core/api/financeApi'
import { financialYearRange } from '../../../core/dateRanges'
import useFirmQuery from '../../../hooks/useFirmQuery'
import '../styles/reports.css'

const SECTIONS = ['Sales', 'Purchases', 'Inventory', 'Financial']

export default function ReportsPage() {
  const [section, setSection] = useState('Sales')
  return <div className="reports-page"><header className="reports-header"><div className="reports-header__top"><div className="reports-header__text"><p className="reports-header__eyebrow"><span aria-hidden="true">#</span> Reports</p><h1 className="reports-header__title">Business Reports</h1><p className="reports-header__description">Server-backed sales, purchase, inventory and financial reports for the current financial year.</p></div></div><div className="reports-section-tabs">{SECTIONS.map((name) => <button key={name} type="button" className={['reports-section-tab', section === name && 'reports-section-tab--active'].filter(Boolean).join(' ')} onClick={() => setSection(name)}>{name}</button>)}</div></header>{section === 'Sales' && <SalesReport />}{section === 'Purchases' && <PurchasesReport />}{section === 'Inventory' && <InventoryReport />}{section === 'Financial' && <FinancialReport />}</div>
}

function useReport(path, params = {}, initialData = null) {
  const queryKey = JSON.stringify(params)
  const fetchReport = useCallback((firmId) => getReportRemote(firmId, path, JSON.parse(queryKey)), [path, queryKey])
  return useFirmQuery(fetchReport, [path, queryKey], { initialData })
}

function TableCard({ title, columns, rows, exportPath, exportParams = {}, emptyMessage = 'No data to report for this period.' }) {
  const { currentUser, currentFirmId } = useAuthAndFirm()
  const canExport = hasExportPermission(currentUser)
  const [exporting, setExporting] = useState(false)
  const exportData = async () => {
    if (!canExport || !currentFirmId || exporting || !exportPath) return
    setExporting(true)
    try { await downloadCsv(currentFirmId, exportPath, exportParams, `${exportPath.split('/').at(-1)}`) } catch (cause) { console.error(errorMessage(cause, 'Unable to export report')) } finally { setExporting(false) }
  }
  const dataColumns = columns.map((column) => ({ ...column, cell: column.cell ?? ((row) => formatTableCell(column, row)) }))
  return <Card className="reports-card"><CardBody><div className="reports-card-header"><h3 className="reports-title">{title}</h3>{exportPath && <Button variant="secondary" size="sm" onClick={exportData} disabled={!canExport || exporting}>{exporting ? 'Exporting…' : 'Export CSV'}</Button>}</div>{rows.length === 0 ? <p className="reports-empty">{emptyMessage}</p> : <DataTable data={rows} columns={dataColumns} getRowId={(row, index) => row.key ?? row.id ?? index} minWidth={700} />}</CardBody></Card>
}

function formatTableCell(column, row) {
  const value = typeof column.accessor === 'function' ? column.accessor(row) : row[column.id]
  if (column.money) return <span className="reports-money">{money(value)}</span>
  if (column.number) return <span className="reports-count">{value ?? 0}</span>
  return String(value ?? '—')
}

function money(value) { return `₹${Number(value ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}` }
function useAuthAndFirm() { const { currentUser } = useAuth(); const { currentFirmId } = useFirmContext(); return { currentUser, currentFirmId } }

function KpiCard({ label, value }) { return <div className="reports-kpi-card"><span className="reports-kpi-card__label">{label}</span><span className="reports-kpi-card__value">{value}</span></div> }
function KpiGrid({ children }) { return <div className="reports-kpi-grid">{children}</div> }
function ReportMessage({ loading, error }) { if (loading) return <p className="reports-loading" role="status">Loading report…</p>; if (error) return <p className="reports-error" role="alert">Could not load report: {errorMessage(error)}</p>; return null }

function SalesReport() {
  const range = financialYearRange()
  const report = useReport('sales', range, { rows: [], totals: {} })
  const rows = (report.data?.rows ?? []).map((row) => ({ ...row, key: row.date }))
  const totals = report.data?.totals ?? {}
  return <><ReportMessage loading={report.loading} error={report.error} /><KpiGrid><KpiCard label="Days Covered" value={rows.length} /><KpiCard label="Transactions" value={totals.count ?? 0} /><KpiCard label="Total Revenue" value={report.data ? money(totals.total) : '—'} /><KpiCard label="Total Due" value={report.data ? money(totals.due) : '—'} /></KpiGrid><TableCard title={`Sales by Day · ${range.label}`} columns={[{ id: 'date', header: 'Date' }, { id: 'count', header: 'Transactions', number: true }, { id: 'subtotal', header: 'Subtotal', money: true }, { id: 'tax', header: 'Tax', money: true }, { id: 'total', header: 'Revenue', money: true }, { id: 'paid', header: 'Paid', money: true }, { id: 'due', header: 'Due', money: true }]} rows={rows} exportPath="exports/sales.csv" exportParams={range} /></>
}

function PurchasesReport() {
  const range = financialYearRange()
  const report = useReport('purchases', range, { rows: [], totals: {} })
  const rows = (report.data?.rows ?? []).map((row) => ({ ...row, key: row.date }))
  const totals = report.data?.totals ?? {}
  return <><ReportMessage loading={report.loading} error={report.error} /><KpiGrid><KpiCard label="Days Covered" value={rows.length} /><KpiCard label="Purchase Orders" value={totals.count ?? 0} /><KpiCard label="Total Spend" value={report.data ? money(totals.total) : '—'} /><KpiCard label="Total Due" value={report.data ? money(totals.due) : '—'} /></KpiGrid><TableCard title={`Purchases by Day · ${range.label}`} columns={[{ id: 'date', header: 'Date' }, { id: 'count', header: 'Orders', number: true }, { id: 'subtotal', header: 'Subtotal', money: true }, { id: 'tax', header: 'Tax', money: true }, { id: 'total', header: 'Spend', money: true }, { id: 'paid', header: 'Paid', money: true }, { id: 'due', header: 'Due', money: true }]} rows={rows} exportPath="exports/purchases.csv" exportParams={range} /></>
}

function InventoryReport() {
  const report = useReport('inventory', {}, [])
  const rows = (report.data ?? []).map((row) => ({ ...row, key: row.id }))
  const lowStocks = rows.filter((row) => row.lowStock)
  return <><ReportMessage loading={report.loading} error={report.error} /><KpiGrid><KpiCard label="Products" value={rows.length} /><KpiCard label="Low Stock Alerts" value={lowStocks.length} /><KpiCard label="Tracked Products" value={rows.filter((row) => row.status === 'active').length} /></KpiGrid><TableCard title="Inventory Status" columns={[{ id: 'code', header: 'Code' }, { id: 'name', header: 'Product' }, { id: 'unit', header: 'Unit' }, { id: 'quantity', header: 'Current Stock', number: true }, { id: 'minStock', header: 'Minimum', number: true }, { id: 'buyingPrice', header: 'Buying Price', money: true }, { id: 'sellingPrice', header: 'Selling Price', money: true }, { id: 'status', header: 'Status' }, { id: 'lowStock', header: 'Stock Alert', cell: (row) => row.lowStock ? 'Low stock' : 'OK' }]} rows={rows} exportPath="exports/products.csv" /></>
}

function FinancialReport() {
  const range = financialYearRange()
  const profitLoss = useReport('profit-loss', range, null)
  const customers = useReport('customers', {}, [])
  const rows = (customers.data ?? []).map((row) => ({ ...row, key: row.id }))
  const values = profitLoss.data ?? {}
  return <><ReportMessage loading={profitLoss.loading || customers.loading} error={profitLoss.error ?? customers.error} /><KpiGrid><KpiCard label="Revenue" value={profitLoss.data ? money(values.revenue) : '—'} /><KpiCard label="COGS" value={profitLoss.data ? money(values.cogs) : '—'} /><KpiCard label="Expenses" value={profitLoss.data ? money(values.expenses) : '—'} /><KpiCard label="Net Profit" value={profitLoss.data ? money(values.netProfit) : '—'} /></KpiGrid><div className="reports-grid"><TableCard title={`Profit & Loss · ${range.label}`} columns={[{ id: 'metric', header: 'Metric' }, { id: 'value', header: 'Amount', money: true }]} rows={profitLoss.data ? [{ key: 'revenue', metric: 'Revenue', value: values.revenue }, { key: 'cogs', metric: 'COGS', value: values.cogs }, { key: 'grossProfit', metric: 'Gross Profit', value: values.grossProfit }, { key: 'expenses', metric: 'Expenses', value: values.expenses }, { key: 'netProfit', metric: 'Net Profit', value: values.netProfit }] : []} exportParams={range} /><TableCard title="Customer Balances" columns={[{ id: 'code', header: 'Code' }, { id: 'name', header: 'Customer' }, { id: 'city', header: 'City' }, { id: 'currentBalance', header: 'Current Balance', money: true }, { id: 'creditLimit', header: 'Credit Limit', money: true }, { id: 'status', header: 'Status' }]} rows={rows} exportPath="exports/customers.csv" /></div></>
}
