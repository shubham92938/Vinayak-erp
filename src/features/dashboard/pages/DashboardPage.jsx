import { useCallback, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Boxes,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  Package,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  UserRound,
  Wallet,
  XCircle,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { getWorkspaceRoutePath } from '../../../config/navigation'
import { hasModulePermission } from '../../../core/accessControl'
import { errorMessage } from '../../../core/api/firmApi'
import { getDashboardRemote } from '../../../core/api/financeApi'
import { financialYearRange } from '../../../core/dateRanges'
import { useAuth, useFirmContext } from '../../../context/hooks'
import useFirmQuery from '../../../hooks/useFirmQuery'
import './DashboardPage.css'

function formatMoney(value) {
  return `₹${Number(value ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function MetricCard({ label, value, note, icon: Icon, tone, trend }) {
  return <article className={`dashboard-metric dashboard-metric--${tone}`}><div className="dashboard-metric__topline"><span className="dashboard-metric__icon"><Icon size={18} strokeWidth={2} aria-hidden="true" /></span><span className="dashboard-metric__label">{label}</span></div><strong className="dashboard-metric__value">{value}</strong><span className="dashboard-metric__note">{trend === 'up' && <ArrowUpRight size={13} aria-hidden="true" />}{trend === 'down' && <ArrowDownRight size={13} aria-hidden="true" />}{note}</span></article>
}

function PanelHeader({ icon: Icon, title, to, actionLabel = 'View All' }) {
  return <div className="dashboard-panel__header"><h2><Icon size={18} aria-hidden="true" />{title}</h2>{to && <Link to={to}>{actionLabel}<ArrowRight size={13} aria-hidden="true" /></Link>}</div>
}

function EmptyPanel({ icon: Icon = Boxes, title, description }) {
  return <div className="dashboard-empty-panel"><span><Icon size={22} aria-hidden="true" /></span><strong>{title}</strong><p>{description}</p></div>
}

function SalesOverview({ rows, salesPath }) {
  const points = rows.slice(-6)
  const max = Math.max(...points.map((row) => Number(row.total ?? 0)), 1)
  return <section className="dashboard-panel dashboard-panel--sales"><PanelHeader icon={BarChart3} title="Sales Overview" to={salesPath} actionLabel="View Report" />{points.length === 0 ? <EmptyPanel icon={BarChart3} title="No sales data yet" description="Sales performance will appear here after your first record." /> : <div className="dashboard-sales-chart" aria-label="Recent sales totals"><div className="dashboard-sales-chart__plot">{points.map((row) => <div className="dashboard-sales-chart__bar-wrap" key={row.month}><span className="dashboard-sales-chart__value">{formatMoney(row.total)}</span><div className="dashboard-sales-chart__bar" style={{ height: `${Math.max(12, (Number(row.total ?? 0) / max) * 100)}%` }} /><span className="dashboard-sales-chart__label">{formatMonth(row.month)}</span></div>)}</div><div className="dashboard-sales-chart__summary"><span><strong>{formatMoney(points.reduce((sum, row) => sum + Number(row.total ?? 0), 0))}</strong> in displayed months</span><span className="dashboard-sales-chart__legend"><i /> Server report</span></div></div>}</section>
}

function formatMonth(value) {
  const [year, month] = String(value ?? '').split('-')
  return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString('en-IN', { month: 'short' })
}

function InventoryAlerts({ alerts, productsPath, currentFirmId }) {
  return <section className="dashboard-panel"><PanelHeader icon={AlertTriangle} title="Inventory Alerts" to={productsPath} />{alerts.length === 0 ? <EmptyPanel icon={Package} title="No inventory alerts" description="Your current stock is above minimum levels." /> : <div className="dashboard-alert-list">{alerts.slice(0, 4).map((product) => { const out = Number(product.quantity ?? 0) <= 0; return <Link key={product.id} to={getWorkspaceRoutePath(currentFirmId, `/products/${product.id}`)} className="dashboard-alert-row"><span className="dashboard-alert-row__image"><Package size={17} aria-hidden="true" /></span><span className="dashboard-alert-row__copy"><strong>{product.name}</strong><small>{out ? 'Out of stock' : `Only ${product.quantity ?? 0} ${product.unit ?? 'units'} remaining`}</small></span><span className={`dashboard-status dashboard-status--${out ? 'danger' : 'warning'}`}>{out ? 'Out of Stock' : 'Low Stock'}</span></Link> })}</div>}</section>
}

function PendingOrders({ orders, ordersPath, currentFirmId }) {
  return <section className="dashboard-panel"><PanelHeader icon={ClipboardList} title="Pending Orders" to={ordersPath} />{orders.length === 0 ? <EmptyPanel icon={ClipboardList} title="No pending orders" description="Orders needing attention will appear here." /> : <div className="dashboard-order-list">{orders.slice(0, 4).map((order) => <Link key={`${order.kind}-${order.id}`} to={getWorkspaceRoutePath(currentFirmId, order.kind === 'sales' ? `/sales-orders/${order.id}` : `/purchase-orders/${order.id}`)} className="dashboard-order-row"><span className="dashboard-order-row__icon"><ClipboardList size={16} aria-hidden="true" /></span><span className="dashboard-order-row__copy"><strong>{order.number}</strong><small>{order.kind === 'sales' ? 'Sales order' : 'Purchase order'}</small></span><span className="dashboard-status dashboard-status--info">{order.status || 'Pending'}</span></Link>)}</div>}</section>
}

export default function DashboardPage() {
  const { currentUser } = useAuth()
  const { currentFirm, currentFirmId } = useFirmContext()
  const [refreshVersion, setRefreshVersion] = useState(0)
  const range = financialYearRange()
  const { fromDate, toDate } = range
  const fetchSummary = useCallback(
    (firmId) => getDashboardRemote(firmId, 'summary', { fromDate, toDate }),
    [fromDate, toDate],
  )
  const fetchSalesChart = useCallback((firmId) => getDashboardRemote(firmId, 'sales-chart', { months: 12 }), [])
  const fetchAlerts = useCallback((firmId) => getDashboardRemote(firmId, 'inventory-alerts'), [])
  const fetchPending = useCallback((firmId) => getDashboardRemote(firmId, 'pending-orders'), [])
  const fetchRecent = useCallback((firmId) => getDashboardRemote(firmId, 'recent-transactions'), [])
  const summary = useFirmQuery(fetchSummary, [range.fromDate, range.toDate, refreshVersion], { initialData: null })
  const salesChart = useFirmQuery(fetchSalesChart, [refreshVersion], { initialData: [] })
  const alerts = useFirmQuery(fetchAlerts, [refreshVersion], { initialData: [] })
  const pending = useFirmQuery(fetchPending, [refreshVersion], { initialData: { salesOrders: [], purchaseOrders: [] } })
  const recent = useFirmQuery(fetchRecent, [refreshVersion], { initialData: [] })
  const loading = summary.loading || salesChart.loading || alerts.loading || pending.loading || recent.loading
  const errors = [summary.error, salesChart.error, alerts.error, pending.error, recent.error].filter(Boolean)
  const summaryData = summary.data ?? {}
  const chartRows = Array.isArray(salesChart.data) ? salesChart.data : []
  const inventoryAlerts = Array.isArray(alerts.data) ? alerts.data : []
  const pendingOrders = useMemo(() => [
    ...(pending.data?.salesOrders ?? []).map((order) => ({ ...order, kind: 'sales' })),
    ...(pending.data?.purchaseOrders ?? []).map((order) => ({ ...order, kind: 'purchases' })),
  ], [pending.data])
  const recentTransactions = Array.isArray(recent.data) ? recent.data : []
  const quickActions = [
    { label: 'Add Product', icon: Package, path: '/products/create', module: 'Products', tone: 'mint' },
    { label: 'Add Customer', icon: UserRound, path: '/customers', module: 'Customers', tone: 'blue' },
    { label: 'Create Sale', icon: ShoppingCart, path: '/sales/new', module: 'Sales', tone: 'green' },
    { label: 'Create Purchase', icon: FilePlus2, path: '/purchase-orders/new', module: 'Purchase Orders', tone: 'lavender' },
    { label: 'View Reports', icon: BarChart3, path: '/reports', module: 'Reports', tone: 'peach' },
  ].filter((action) => hasModulePermission(currentUser, action.module, 'view'))
  const displayName = currentUser?.name?.split(' ')[0] || 'there'
  const transactionsPath = getWorkspaceRoutePath(currentFirmId, '/transactions')
  const reportsPath = getWorkspaceRoutePath(currentFirmId, '/reports')
  const productsPath = getWorkspaceRoutePath(currentFirmId, '/inventory')
  const ordersPath = getWorkspaceRoutePath(currentFirmId, '/orders')
  return <div className="dashboard-page"><header className="dashboard-page__header"><div><p className="dashboard-page__eyebrow">Overview</p><h1>Good morning, {displayName}!</h1><p>Here’s what’s happening with {currentFirm?.name || 'your business'} today.</p></div><div className="dashboard-page__controls"><button type="button" className="dashboard-filter-button"><CalendarDays size={15} aria-hidden="true" /> {range.label}</button><button type="button" className="dashboard-filter-button" onClick={() => setRefreshVersion((value) => value + 1)} disabled={loading}><RefreshCw size={15} aria-hidden="true" /> Refresh</button></div>{errors.length > 0 && <p className="dashboard-load-error" role="alert">Could not load all dashboard data: {errorMessage(errors[0])}</p>}{loading && <p className="dashboard-loading" role="status">Loading dashboard…</p>}</header><section className="dashboard-metrics" aria-label="Business summary"><MetricCard label="Total Sales" value={summaryData.salesTotal === undefined ? '—' : formatMoney(summaryData.salesTotal)} note={`${summaryData.counts?.sales ?? 0} recorded`} icon={ShoppingCart} tone="green" trend="up" /><MetricCard label="Total Purchases" value={summaryData.purchaseTotal === undefined ? '—' : formatMoney(summaryData.purchaseTotal)} note={`${summaryData.counts?.purchases ?? 0} recorded`} icon={ShoppingCart} tone="blue" /><MetricCard label="Revenue" value={summaryData.salesTotal === undefined ? '—' : formatMoney(summaryData.salesTotal)} note="From server summary" icon={TrendingUp} tone="mint" trend="up" /><MetricCard label="Receivable" value={summaryData.receivable === undefined ? '—' : formatMoney(summaryData.receivable)} note="Customer balances" icon={Wallet} tone="peach" /><MetricCard label="Payable" value={summaryData.payable === undefined ? '—' : formatMoney(summaryData.payable)} note="Vendor balances" icon={Wallet} tone="lavender" /><MetricCard label="Total Products" value={summaryData.counts?.products ?? '—'} note={`${inventoryAlerts.length} stock alerts`} icon={Boxes} tone="aqua" /></section><section className="dashboard-panels dashboard-panels--top"><SalesOverview rows={chartRows} salesPath={reportsPath} /><InventoryAlerts alerts={inventoryAlerts} productsPath={productsPath} currentFirmId={currentFirmId} /><PendingOrders orders={pendingOrders} ordersPath={ordersPath} currentFirmId={currentFirmId} /></section><section className="dashboard-panels dashboard-panels--bottom"><section className="dashboard-panel dashboard-panel--transactions"><PanelHeader icon={CheckCircle2} title="Recent Transactions" to={transactionsPath} />{recentTransactions.length === 0 ? <EmptyPanel icon={CheckCircle2} title="No transactions yet" description="Completed sales and payments will appear here." /> : <div className="dashboard-transactions-table-wrap"><table className="dashboard-transactions-table"><thead><tr><th>Date</th><th>Reference</th><th>Type</th><th>Amount</th><th>Status</th></tr></thead><tbody>{recentTransactions.slice(0, 5).map((transaction) => <tr key={transaction.id}><td>{formatDate(transaction.date)}</td><td><strong>{transaction.id}</strong></td><td>{transaction.type}</td><td className="tabular-nums">{formatMoney(transaction.amount)}</td><td><span className="dashboard-status dashboard-status--info">Recorded</span></td></tr>)}</tbody></table></div>}</section><section className="dashboard-panel dashboard-panel--quick-actions"><PanelHeader icon={ArrowUpRight} title="Quick Actions" /><div className="dashboard-quick-actions">{quickActions.map((action) => { const Icon = action.icon; return <Link key={action.label} to={getWorkspaceRoutePath(currentFirmId, action.path)} className={`dashboard-quick-action dashboard-quick-action--${action.tone}`}><Icon size={21} aria-hidden="true" /><span>{action.label}</span></Link> })}</div>{quickActions.length === 0 && <EmptyPanel icon={XCircle} title="No actions available" description="Your role does not have quick actions enabled." />}</section></section></div>
}
