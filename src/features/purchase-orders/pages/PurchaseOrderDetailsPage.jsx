import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { Badge, Button, Card, CardBody, useToast } from '../../../components/ui'
import {
  cancelPurchaseOrder as cancelLocalPurchaseOrder,
  confirmPurchaseOrder as confirmLocalPurchaseOrder,
  getPurchaseOrderById,
  orderStock as receiveLocalPurchaseOrder,
} from '../../../core/purchaseOrderStore'
import {
  cancelPurchaseOrderRemote,
  confirmPurchaseOrderRemote,
  getPurchaseOrderRemote,
  receivePurchaseOrderRemote,
} from '../services/purchaseOrderApiService'
import { formatMoney, formatDate, getPendingReceiptItems } from './purchaseOrderUtils'
import '../styles/purchaseOrders.css'

export default function PurchaseOrderDetailsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { orderId } = useParams()
  const toast = useToast()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canApprove = hasModulePermission(currentUser, 'Purchase Orders', 'approve') || hasModulePermission(currentUser, 'Purchase Orders', 'edit')
  const canEdit = hasModulePermission(currentUser, 'Purchase Orders', 'edit')
  const [tab, setTab] = useState('Overview')
  const [order, setOrder] = useState(() => currentFirmId ? null : getPurchaseOrderById(orderId))
  const [loading, setLoading] = useState(Boolean(currentFirmId))
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const routePrefix = location.pathname.startsWith('/firms/') && currentFirmId
    ? `/firms/${currentFirmId}/workspace`
    : ''

  useEffect(() => {
    let active = true
    if (!currentFirmId) {
      // Keep legacy/demo routes backed by the local purchase-order store.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOrder(getPurchaseOrderById(orderId))
      setLoading(false)
      return () => { active = false }
    }

    setLoading(true)
    getPurchaseOrderRemote(currentFirmId, orderId)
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

  const goBack = () => navigate(`${routePrefix}/purchase-orders`)

  if (loading) {
    return <div className="purchase-orders-page"><p className="purchase-orders-loading">Loading purchase order…</p></div>
  }

  if (!order) {
    return (
      <div className="purchase-orders-page">
        <h1>Purchase order not found</h1>
        <p className="purchase-orders-load-error">{error?.message ?? 'The selected purchase order is not available in the current firm.'}</p>
        <Button variant="secondary" onClick={goBack}>Back to Purchase Orders</Button>
      </div>
    )
  }

  const totalQty = (order.items ?? []).reduce((sum, item) => sum + Number(item.quantity ?? item.qty ?? 0), 0)
  const pendingItems = getPendingReceiptItems(order)
  const receivedQty = Number(order.receivedQty ?? 0)

  const handleApprove = async () => {
    if (!canApprove || saving || order.status !== 'Draft') return
    setSaving(true)
    try {
      const updated = currentFirmId
        ? await confirmPurchaseOrderRemote(currentFirmId, order.id)
        : confirmLocalPurchaseOrder(order.id)
      if (!updated && currentFirmId) throw new Error('Could not approve purchase order')
      setOrder(updated ?? getPurchaseOrderById(order.id))
      toast.success('Purchase order approved')
    } catch (cause) {
      toast.error(cause?.message ?? 'Could not approve purchase order')
    } finally {
      setSaving(false)
    }
  }

  const handleReceive = async () => {
    if (!canEdit || saving || ['Draft', 'Cancelled'].includes(order.status)) return
    if (pendingItems.length === 0) {
      toast.info('All ordered quantities have already been received.')
      return
    }
    setSaving(true)
    try {
      const updated = currentFirmId
        ? await receivePurchaseOrderRemote(currentFirmId, order.id, pendingItems)
        : receiveLocalPurchaseOrder(order.id, order.items)
      if (!updated && currentFirmId) throw new Error('Could not record receipt')
      setOrder(updated ?? getPurchaseOrderById(order.id))
      toast.success('Goods received. Stock updated.')
    } catch (cause) {
      toast.error(cause?.message ?? 'Could not record receipt')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = async () => {
    if (!canEdit || saving || ['Received', 'Fulfilled', 'Cancelled'].includes(order.status) || receivedQty > 0) return
    setSaving(true)
    try {
      const updated = currentFirmId
        ? await cancelPurchaseOrderRemote(currentFirmId, order.id)
        : cancelLocalPurchaseOrder(order.id)
      if (!updated && currentFirmId) throw new Error('Could not cancel purchase order')
      setOrder(updated ?? getPurchaseOrderById(order.id))
      toast.success('Purchase order cancelled')
    } catch (cause) {
      toast.error(cause?.message ?? 'Could not cancel purchase order')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="purchase-orders-page">
      <header className="purchase-orders-header">
        <div className="purchase-orders-details-header">
          <div className="purchase-orders-header__text">
            <p className="purchase-orders-header__eyebrow"><span aria-hidden="true">#</span> Purchase Order</p>
            <h1 className="purchase-orders-header__title">{order.number}</h1>
            <p className="purchase-orders-header__description">
              Vendor: {order.vendorName} · {formatDate(order.orderDate)} · Status: {order.status}
            </p>
          </div>
          <div className="purchase-orders-details-actions">
            <Button variant="secondary" onClick={goBack}>Back to Orders</Button>
            <Button variant="secondary" onClick={handleApprove} disabled={order.status !== 'Draft' || !canApprove || saving}>Approve</Button>
            <Button variant="secondary" onClick={handleReceive} disabled={['Draft', 'Cancelled'].includes(order.status) || pendingItems.length === 0 || !canEdit || saving}>Record Receipt</Button>
            <Button variant="secondary" onClick={handleCancel} disabled={['Received', 'Fulfilled', 'Cancelled'].includes(order.status) || receivedQty > 0 || !canEdit || saving}>Cancel</Button>
          </div>
        </div>
        <div className="purchase-orders-tabs">
          {['Overview', 'Items', 'Receipts'].map((tabName) => (
            <button
              key={tabName}
              type="button"
              className={['purchase-order-tab', tab === tabName && 'purchase-order-tab--active'].filter(Boolean).join(' ')}
              onClick={() => setTab(tabName)}
            >
              {tabName}
            </button>
          ))}
        </div>
      </header>

      {tab === 'Overview' && (
        <div className="purchase-orders-detail-grid">
          <Stat label="Order Number" value={order.number} />
          <Stat label="Vendor" value={order.vendorName} />
          <Stat label="Status" value={<Badge variant={statusVariant(order.status)} size="sm">{order.status}</Badge>} />
          <Stat label="Order Date" value={formatDate(order.orderDate)} />
          <Stat label="Expected Delivery" value={formatDate(order.expectedDelivery)} />
          <Stat label="Total Value" value={formatMoney(order.total)} />
          <Stat label="Received Qty" value={receivedQty} />
          <Stat label="Pending Qty" value={Math.max(0, totalQty - receivedQty)} />
        </div>
      )}

      {tab === 'Items' && (
        <Card className="purchase-orders-card">
          <CardBody>
            <h3>Items</h3>
            <table className="purchase-orders-detail-table">
              <thead>
                <tr><th>Product</th><th>Qty</th><th className="align-right">Price</th><th className="align-right">Amount</th></tr>
              </thead>
              <tbody>
                {(order.items ?? []).map((item, index) => {
                  const quantity = Number(item.quantity ?? item.qty ?? 0)
                  return (
                    <tr key={`${item.productId}-${index}`}>
                      <td>{item.name ?? item.productId}</td>
                      <td>{quantity}</td>
                      <td className="align-right">{formatMoney(item.price)}</td>
                      <td className="align-right">{formatMoney(quantity * Number(item.price ?? 0))}</td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr><td colSpan={4} className="align-right"><strong>Total: {formatMoney(order.total)}</strong></td></tr>
              </tfoot>
            </table>
          </CardBody>
        </Card>
      )}

      {tab === 'Receipts' && (
        <Card className="purchase-orders-card">
          <CardBody>
            <h3>Goods Received</h3>
            <p className="purchase-orders-receipt-note">
              {receivedQty > 0
                ? `${receivedQty} of ${totalQty} units received. Stock has been updated.`
                : 'No goods received yet.'}
            </p>
            <table className="purchase-orders-detail-table">
              <thead>
                <tr><th>Product</th><th>Qty Ordered</th><th>Qty Received</th><th>Qty Remaining</th></tr>
              </thead>
              <tbody>
                {(order.items ?? []).map((item, index) => {
                  const quantity = Number(item.quantity ?? item.qty ?? 0)
                  const received = order.receivedItems?.find((entry) => entry.productId === item.productId)
                  const itemReceived = Number(received?.quantity ?? received?.qty ?? 0)
                  return (
                    <tr key={`${item.productId}-${index}`}>
                      <td>{item.name ?? item.productId}</td>
                      <td>{quantity}</td>
                      <td>{itemReceived}</td>
                      <td>{Math.max(0, quantity - itemReceived)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </CardBody>
        </Card>
      )}
    </div>
  )
}

function statusVariant(status) {
  if (['Received', 'Fulfilled'].includes(status)) return 'success'
  if (['Confirmed', 'Approved', 'Ordered'].includes(status)) return 'info'
  if (status === 'Partially Received') return 'warning'
  if (status === 'Draft') return 'neutral'
  return 'danger'
}

function Stat({ label, value }) {
  return (
    <div className="purchase-orders-stat">
      <span className="purchase-orders-stat__label">{label}</span>
      <span className="purchase-orders-stat__value">{value}</span>
    </div>
  )
}
