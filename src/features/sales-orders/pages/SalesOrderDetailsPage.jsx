import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { Button, Card, CardBody, useToast } from '../../../components/ui'
import {
  cancelSalesOrder as cancelLocalSalesOrder,
  confirmSalesOrder as confirmLocalSalesOrder,
  fulfillSalesOrder as fulfillLocalSalesOrder,
  getSalesOrderById,
} from '../services/salesOrderService'
import {
  cancelSalesOrderRemote,
  confirmSalesOrderRemote,
  convertSalesOrderToSaleRemote,
  fulfillSalesOrderRemote,
  getSalesOrderRemote,
} from '../services/salesOrderApiService'
import { listAccountsRemote } from '../../transactions/services/transactionApiService'
import { formatMoney, formatDate, getSaleOrderTotals } from '../components/salesOrderUtils'
import '../styles/salesOrders.css'

const TABS = ['Overview', 'Fulfillment']

export default function SalesOrderDetailsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { orderId } = useParams()
  const toast = useToast()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canApprove = hasModulePermission(currentUser, 'Sales Orders', 'approve') || hasModulePermission(currentUser, 'Sales Orders', 'edit')
  const canEdit = hasModulePermission(currentUser, 'Sales Orders', 'edit')
  const [tab, setTab] = useState('Overview')
  const [order, setOrder] = useState(() => currentFirmId ? null : getSalesOrderById(orderId))
  const [loading, setLoading] = useState(Boolean(currentFirmId))
  const [error, setError] = useState(null)
  const [fulfillQty, setFulfillQty] = useState('')
  const [fulfilledDetails, setFulfilledDetails] = useState(false)
  const [saving, setSaving] = useState(false)
  const [accounts, setAccounts] = useState([])
  const [accountsLoading, setAccountsLoading] = useState(false)
  const [advanceAccountId, setAdvanceAccountId] = useState('')
  const routePrefix = location.pathname.startsWith('/firms/') && currentFirmId
    ? `/firms/${currentFirmId}/workspace`
    : ''
  const isRecordedOrdersRoute = location.pathname.includes('/orders/details/') || new URLSearchParams(location.search).get('source') === 'orders'

  useEffect(() => {
    let active = true
    if (!currentFirmId) {
      // Keep the legacy compatibility route backed by the local store.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOrder(getSalesOrderById(orderId))
      setLoading(false)
      return () => { active = false }
    }

    setLoading(true)
    getSalesOrderRemote(currentFirmId, orderId)
      .then((record) => {
        if (active) {
          setOrder(record)
          setError(null)
        }
      })
      .catch((cause) => {
        if (active) {
          setOrder(null)
          setError(cause)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [currentFirmId, orderId])

  useEffect(() => {
    let active = true
    if (!currentFirmId || !order || Number(order.advance ?? 0) <= 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAccounts([])
      setAdvanceAccountId('')
      setAccountsLoading(false)
      return () => { active = false }
    }

    setAccountsLoading(true)
    listAccountsRemote(currentFirmId)
      .then((rows) => {
        if (active) {
          const activeRows = rows.filter((account) => String(account.status ?? 'active').toLowerCase() !== 'inactive')
          setAccounts(activeRows)
          setAdvanceAccountId((current) => current || activeRows[0]?.id || '')
        }
      })
      .catch(() => {
        if (active) setAccounts([])
      })
      .finally(() => {
        if (active) setAccountsLoading(false)
      })

    return () => { active = false }
  }, [currentFirmId, order])

  const goBack = () => navigate(`${routePrefix}/${isRecordedOrdersRoute ? 'orders' : 'sales-orders'}`)

  if (loading) {
    return <div className="sales-orders-page"><p className="sales-orders-loading">Loading sales order…</p></div>
  }

  if (!order) {
    return (
      <div className="sales-orders-page">
        <h1>Order not found</h1>
        <p className="sales-orders-load-error">{error?.message ?? 'The selected sales order is not available in the current firm.'}</p>
        <Button variant="secondary" onClick={goBack}>Back to Sales Orders</Button>
      </div>
    )
  }

  const totals = getSaleOrderTotals(order)
  const fulfilledQty = Number(order.fulfilledQty ?? 0)

  const handleFulfill = async () => {
    if (!canEdit || saving) return
    const targetQty = Number(fulfillQty)
    if (!Number.isFinite(targetQty) || targetQty <= fulfilledQty) {
      toast.error(`Enter a target quantity greater than the current fulfilled quantity (${fulfilledQty})`)
      return
    }

    setSaving(true)
    try {
      const updated = currentFirmId
        ? await fulfillSalesOrderRemote(currentFirmId, order.id, buildFulfillmentItems(order, targetQty))
        : fulfillLocalSalesOrder(order.id, targetQty)
      if (!updated) throw new Error('Could not record fulfillment')
      setOrder(updated)
      setFulfilledDetails(true)
      setFulfillQty('')
      toast.success('Fulfillment recorded')
    } catch (cause) {
      toast.error(cause?.message ?? 'Could not record fulfillment')
    } finally {
      setSaving(false)
    }
  }

  const handleConfirm = async () => {
    if (!canApprove || saving) return
    setSaving(true)
    try {
      const updated = currentFirmId
        ? await confirmSalesOrderRemote(currentFirmId, order.id)
        : confirmLocalSalesOrder(order.id)
      if (!updated) throw new Error('Could not confirm order')
      setOrder(updated)
      toast.success('Sales order confirmed')
    } catch (cause) {
      toast.error(cause?.message ?? 'Could not confirm order')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = async () => {
    if (!canEdit || saving) return
    setSaving(true)
    try {
      const updated = currentFirmId
        ? await cancelSalesOrderRemote(currentFirmId, order.id)
        : cancelLocalSalesOrder(order.id)
      if (!updated) throw new Error('Could not cancel order')
      setOrder(updated)
      toast.success('Sales order cancelled')
    } catch (cause) {
      toast.error(cause?.message ?? 'Could not cancel order')
    } finally {
      setSaving(false)
    }
  }

  const handleConvert = async () => {
    if (!currentFirmId || !canEdit || saving || order.convertedSaleId || order.status === 'Draft' || order.status === 'Cancelled') return
    if (Number(order.advance ?? 0) > 0 && !advanceAccountId) {
      toast.error('Select an account for the order advance before converting')
      return
    }

    setSaving(true)
    try {
      const sale = await convertSalesOrderToSaleRemote(currentFirmId, order.id, advanceAccountId)
      toast.success(`Sales order converted to ${sale.number}`)
      navigate(`${routePrefix}/sales/${sale.id}`)
    } catch (cause) {
      toast.error(cause?.message ?? 'Could not convert sales order')
    } finally {
      setSaving(false)
    }
  }

  const canConvert = Boolean(currentFirmId && canEdit && !order.convertedSaleId && !['Draft', 'Cancelled'].includes(order.status))

  return (
    <div className="sales-orders-page">
      <header className="sales-orders-header">
        <div className="sales-orders-details-header">
          <div className="sales-orders-header__text">
            <p className="sales-orders-header__eyebrow"><span aria-hidden="true">#</span> Sales Order</p>
            <h1 className="sales-orders-header__title">{order.number}</h1>
            <p className="sales-orders-header__description">
              Customer: {order.customerName} · {formatDate(order.orderDate)} · Status: {order.status}
            </p>
          </div>
          <div className="sales-orders-details-actions">
            <Button variant="secondary" onClick={goBack}>Back to Orders</Button>
            <Button variant="secondary" onClick={handleConfirm} disabled={order.status !== 'Draft' || !canApprove || saving}>Confirm Order</Button>
            {currentFirmId && Number(order.advance ?? 0) > 0 && (
              <select
                value={advanceAccountId}
                onChange={(event) => setAdvanceAccountId(event.target.value)}
                disabled={accountsLoading || saving}
                aria-label="Advance account for conversion"
                title="Advance account for conversion"
              >
                <option value="">{accountsLoading ? 'Loading accounts…' : 'Select advance account'}</option>
                {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
              </select>
            )}
            {currentFirmId && <Button variant="secondary" onClick={handleConvert} disabled={!canConvert || accountsLoading || saving}>Convert to Sale</Button>}
            <Button variant="secondary" onClick={handleCancel} disabled={['Fulfilled', 'Completed', 'Cancelled'].includes(order.status) || !canEdit || saving}>Cancel Order</Button>
          </div>
        </div>
        <div className="sales-orders-tabs">
          {TABS.map((tabName) => (
            <button
              key={tabName}
              type="button"
              className={['sales-order-tab', tab === tabName && 'sales-order-tab--active'].filter(Boolean).join(' ')}
              onClick={() => setTab(tabName)}
            >
              {tabName}
            </button>
          ))}
        </div>
      </header>

      {tab === 'Overview' && (
        <div className="sales-orders-detail-grid">
          <Stat label="Order Number" value={order.number} />
          <Stat label="Customer" value={order.customerName} />
          <Stat label="Status" value={order.status} />
          <Stat label="Order Date" value={formatDate(order.orderDate)} />
          <Stat label="Expected Delivery" value={formatDate(order.expectedDelivery)} />
          <Stat label="Product Subtotal" value={formatMoney(totals.subtotal)} />
          <Stat label="Tax" value={formatMoney(totals.taxTotal)} />
          <Stat label="Gross Bill" value={formatMoney(order.grossTotal ?? totals.subtotal + totals.taxTotal)} />
          <Stat label="Subsidy" value={`${order.subsidyRate ?? 0}% · ${formatMoney(order.subsidyAmount ?? 0)}`} />
          <Stat label="Customer Payable" value={formatMoney(totals.total)} />
          <Stat label="Advance Paid" value={formatMoney(order.advance ?? 0)} />
          <Stat label="Due Amount" value={formatMoney(order.due ?? Math.max(0, totals.total - (order.advance ?? 0)))} />
          <Stat label="Fulfilled Qty" value={fulfilledQty} />
          <Stat label="Pending Qty" value={totals.pendingQty} />
        </div>
      )}

      {tab === 'Fulfillment' && (
        <Card className="sales-orders-card">
          <CardBody>
            <h3>Record Fulfillment</h3>
            <div className="sales-orders-fulfill">
              <input
                type="number"
                min={fulfilledQty + 1}
                placeholder="Target fulfilled qty"
                value={fulfillQty}
                onChange={(event) => setFulfillQty(event.target.value)}
                aria-label="Target fulfilled quantity"
              />
              <Button onClick={handleFulfill} disabled={!fulfillQty || !canEdit || saving}>{saving ? 'Saving…' : 'Update Fulfilled Qty'}</Button>
              {fulfilledDetails && <span className="sales-orders-fulfilled-badge">Fulfillment recorded</span>}
            </div>
            <FulfillTable order={order} />
          </CardBody>
        </Card>
      )}
    </div>
  )
}

function buildFulfillmentItems(order, targetQty) {
  let remainingTarget = Math.min(targetQty, order.items.reduce((sum, item) => sum + Number(item.qty ?? item.quantity ?? 0), 0))
  const desiredByProduct = new Map()
  for (const item of order.items) {
    const lineTarget = Math.min(Number(item.qty ?? item.quantity ?? 0), remainingTarget)
    desiredByProduct.set(item.productId, (desiredByProduct.get(item.productId) ?? 0) + lineTarget)
    remainingTarget -= lineTarget
  }

  const fulfilledByProduct = new Map()
  for (const item of order.fulfilledItems ?? []) {
    fulfilledByProduct.set(item.productId, (fulfilledByProduct.get(item.productId) ?? 0) + Number(item.quantity ?? item.qty ?? 0))
  }

  return [...desiredByProduct.entries()]
    .map(([productId, desired]) => ({
      productId,
      quantity: Math.max(0, desired - (fulfilledByProduct.get(productId) ?? 0)),
    }))
    .filter((item) => item.quantity > 0)
}

function Stat({ label, value }) {
  return (
    <div className="sales-orders-stat">
      <span className="sales-orders-stat__label">{label}</span>
      <span className="sales-orders-stat__value">{value}</span>
    </div>
  )
}

function FulfillTable({ order }) {
  return (
    <table className="sales-orders-detail-table">
      <thead><tr><th>Product</th><th>Qty Ordered</th><th>Fulfilled</th></tr></thead>
      <tbody>
        {order.items.map((item, index) => {
          const fulfilled = order.fulfilledItems?.find((entry) => entry.productId === item.productId)
          return (
            <tr key={`${item.productId}-${index}`}>
              <td>{item.name ?? item.productId}</td>
              <td>{item.qty ?? item.quantity}</td>
              <td>{fulfilled?.quantity ?? fulfilled?.qty ?? 0}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
