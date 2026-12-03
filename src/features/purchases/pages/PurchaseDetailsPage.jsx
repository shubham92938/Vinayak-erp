import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Badge, Button, Card, CardBody, ConfirmDialog, useToast } from '../../../components/ui'
import RecordPaymentModal from '../../../components/data/RecordPaymentModal'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { errorMessage } from '../../../core/api/firmApi'
import { invalidateResources, loadResource } from '../../../core/firmResources'
import useFirmQuery from '../../../hooks/useFirmQuery'
import useFirmResource from '../../../hooks/useFirmResource'
import {
  cancelPurchaseRemote,
  deletePurchaseRemote,
  getPurchaseRemote,
  recordPurchasePaymentRemote,
} from '../services/purchaseApiService'
import { formatMoney, formatDate } from '../utils/purchaseUtils'
import '../styles/purchases.css'

export default function PurchaseDetailsPage() {
  const navigate = useNavigate()
  const { purchaseId } = useParams()
  const toast = useToast()
  const { currentUser, currentFirmId } = useAuthAndFirm()
  const [showPayment, setShowPayment] = useState(false)
  const [showCancel, setShowCancel] = useState(false)
  const [saving, setSaving] = useState(false)
  const fetchPurchase = useCallback((firmId) => getPurchaseRemote(firmId, purchaseId), [purchaseId])
  const { data: purchase, loading, error, refresh } = useFirmQuery(fetchPurchase, [purchaseId], { initialData: null })
  const { items: vendors } = useFirmResource('vendors')
  const { items: products } = useFirmResource('products')
  const canPay = hasModulePermission(currentUser, 'Payment Out', 'create')
  const canEdit = hasModulePermission(currentUser, 'Purchases', 'edit')
  const canDelete = hasModulePermission(currentUser, 'Purchases', 'delete')

  if (loading) return <div className="purchases-page"><p className="purchases-loading">Loading purchase…</p></div>
  if (!purchase) {
    return <div className="purchases-page"><h1>Purchase not found</h1><p className="purchases-load-error">{errorMessage(error, 'The purchase is not available in this firm.')}</p><Button variant="secondary" onClick={() => navigate('../purchases')}>Back to Purchases</Button></div>
  }

  const vendor = vendors.find((entry) => entry.id === purchase.vendorId)
  const status = String(purchase.status ?? '').toLowerCase()
  const canRecordPayment = canPay && status !== 'cancelled' && Number(purchase.due ?? 0) > 0

  const recordPayment = async (payment) => {
    if (!currentFirmId) throw new Error('Select a firm before recording payment')
    await recordPurchasePaymentRemote(currentFirmId, purchase.id, payment)
    invalidateResources('accounts', 'vendors')
    await refresh()
  }

  const cancel = async () => {
    if (!currentFirmId || !canEdit) return
    setSaving(true)
    try {
      await cancelPurchaseRemote(currentFirmId, purchase.id)
      void loadResource('products', { force: true }).catch(() => undefined)
      invalidateResources('accounts', 'vendors')
      toast.success('Purchase cancelled')
      setShowCancel(false)
      await refresh()
    } catch (cause) {
      toast.error(errorMessage(cause, 'Unable to cancel purchase'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!currentFirmId || !canDelete || !['draft', 'cancelled'].includes(status)) return
    setSaving(true)
    try {
      await deletePurchaseRemote(currentFirmId, purchase.id)
      toast.success('Purchase deleted')
      navigate('../purchases')
    } catch (cause) {
      toast.error(errorMessage(cause, 'Unable to delete purchase'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="purchases-page">
      <header className="purchases-header">
        <div className="purchases-details-header">
          <div className="purchases-header__text">
            <p className="purchases-header__eyebrow"><span aria-hidden="true">#</span> Purchase Details</p>
            <h1 className="purchases-header__title">{purchase.number}</h1>
            <p className="purchases-header__description">Vendor: {vendor?.name ?? purchase.vendorName} · Vendor Invoice: {purchase.vendorInvoiceNumber || '—'} · {formatDate(purchase.purchaseDate)}</p>
          </div>
          <div className="purchases-details-actions">
            {canRecordPayment && <Button onClick={() => setShowPayment(true)}>Record Payment</Button>}
            {canEdit && !['cancelled', 'paid'].includes(status) && <Button variant="secondary" onClick={() => setShowCancel(true)} disabled={saving}>Cancel Purchase</Button>}
            {canDelete && ['draft', 'cancelled'].includes(status) && <Button variant="danger" onClick={remove} disabled={saving}>Delete</Button>}
            <Button variant="secondary" onClick={() => navigate('../purchases')}>Back to Purchases</Button>
          </div>
        </div>
      </header>

      <Card className="purchases-detail-card">
        <CardBody>
          <div className="purchases-detail-grid">
            <Stat label="Vendor" value={vendor?.name ?? purchase.vendorName} />
            <Stat label="Vendor Invoice Number" value={purchase.vendorInvoiceNumber || '—'} mono />
            <Stat label="Date" value={formatDate(purchase.purchaseDate)} />
            <Stat label="Status" value={<Badge variant={statusVariant(status)} size="sm">{purchase.status}</Badge>} />
            <Stat label="Total Amount" value={formatMoney(purchase.total)} />
            <Stat label="Paid Amount" value={formatMoney(purchase.paid)} />
            <Stat label="Due Amount" value={formatMoney(purchase.due)} />
            <Stat label="Notes" value={purchase.notes || '—'} />
          </div>
          {purchase.items.length === 0 ? (
            <p className="purchases-empty">No product lines recorded. Header totals are shown above.</p>
          ) : (
            <table className="purchases-detail-table">
              <thead><tr><th>Product</th><th>Qty</th><th className="align-right">Buying Price</th><th className="align-right">Amount</th></tr></thead>
              <tbody>
                {purchase.items.map((item, index) => {
                  const product = products.find((entry) => entry.id === item.productId)
                  const quantity = Number(item.quantity ?? item.qty ?? 0)
                  return <tr key={`${item.productId}-${index}`}><td>{product?.name ?? item.name ?? item.productId}</td><td>{quantity}</td><td className="align-right">{formatMoney(item.price)}</td><td className="align-right">{formatMoney(quantity * Number(item.price ?? 0))}</td></tr>
                })}
              </tbody>
            </table>
          )}
        </CardBody>
      </Card>

      <RecordPaymentModal open={showPayment} onClose={() => setShowPayment(false)} onSubmit={recordPayment} due={purchase.due} direction="out" />
      <ConfirmDialog open={showCancel} onClose={() => setShowCancel(false)} onConfirm={cancel} title="Cancel purchase?" description="This will cancel the purchase according to the backend rules." confirmLabel="Cancel Purchase" tone="danger" />
    </div>
  )
}

function useAuthAndFirm() {
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  return { currentUser, currentFirmId }
}

function statusVariant(status) {
  if (status === 'paid') return 'success'
  if (status === 'draft') return 'neutral'
  if (status === 'confirmed') return 'info'
  if (status === 'partially paid') return 'warning'
  return 'danger'
}

function Stat({ label, value }) {
  return <div className="purchases-stat"><span className="purchases-stat__label">{label}</span><span className="purchases-stat__value">{value}</span></div>
}
