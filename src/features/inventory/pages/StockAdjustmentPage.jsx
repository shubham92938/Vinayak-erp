import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getWorkspaceRoutePath } from '../../../config/navigation'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { errorMessage } from '../../../core/api/firmApi'
import useFirmQuery from '../../../hooks/useFirmQuery'
import useFirmResource from '../../../hooks/useFirmResource'
import { loadResource } from '../../../core/firmResources'
import { Button, Card, CardBody, Modal, Select, useToast } from '../../../components/ui'
import { FormField, FormGrid, FormInput, FormSection } from '../../../components/forms'
import { createAdjustment, listStockMovementsRemote } from '../services/inventoryService'
import '../styles/inventory.css'

export default function StockAdjustmentPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canEditInventory = hasModulePermission(currentUser, 'Inventory', 'edit')
  const { items: products } = useFirmResource('products')
  const [form, setForm] = useState({ productId: '', newQuantity: '', reason: '' })
  const [errors, setErrors] = useState({})
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const selectedProduct = products.find((product) => product.id === form.productId)
  const fetchHistory = useCallback((firmId) => form.productId ? listStockMovementsRemote(firmId, { productId: form.productId, type: 'adjustment' }) : Promise.resolve([]), [form.productId])
  const { data: history = [], refresh: refreshHistory } = useFirmQuery(fetchHistory, [form.productId], { initialData: [] })

  const validate = () => {
    const next = {}
    if (!form.productId) next.productId = 'Select a product'
    if (form.newQuantity === '' || Number(form.newQuantity) < 0) next.newQuantity = 'New quantity cannot be negative'
    if (!form.reason.trim()) next.reason = 'Enter an adjustment reason'
    setErrors(next)
    return Object.keys(next).length === 0
  }
  const submit = (event) => { event.preventDefault(); if (canEditInventory && validate()) setConfirmOpen(true) }
  const confirm = async () => {
    if (!currentFirmId || !selectedProduct || saving) return
    setSaving(true)
    try {
      await createAdjustment(currentFirmId, { productId: form.productId, newQuantity: Number(form.newQuantity), reason: form.reason.trim() })
      toast.success('Stock adjusted')
      setConfirmOpen(false)
      await Promise.all([refreshHistory(), loadResource('products', { force: true })])
    } catch (cause) {
      toast.error(errorMessage(cause, 'Could not adjust stock'))
    } finally { setSaving(false) }
  }
  return <div className="inventory-page"><header className="inventory-header"><div className="inventory-header__top"><div className="inventory-header__text"><p className="inventory-header__eyebrow"><span aria-hidden="true">#</span> Stock Adjustments</p><h1 className="inventory-header__title">Adjustments</h1><p className="inventory-header__description">Set a product quantity directly. The server records the movement.</p></div><Button size="sm" variant="secondary" onClick={() => navigate(getWorkspaceRoutePath(currentFirmId, '/inventory'))}>Back to Inventory</Button></div></header><Card className="inventory-card"><CardBody><form className="inventory-form" onSubmit={submit} noValidate><FormSection><FormGrid><FormField label="Product" error={errors.productId} required><Select value={form.productId} onChange={(event) => setForm((current) => ({ ...current, productId: event.target.value }))} options={products.map((product) => ({ value: product.id, label: `${product.name} (${product.code})` }))} placeholder="Select product" /></FormField><FormField label="Current Quantity"><FormInput readOnly value={selectedProduct?.quantity ?? 0} /></FormField><FormField label="New Quantity" error={errors.newQuantity} required><FormInput type="number" min="0" value={form.newQuantity} onChange={(event) => setForm((current) => ({ ...current, newQuantity: event.target.value }))} /></FormField><FormField label="Adjustment Reason" error={errors.reason} required><FormInput value={form.reason} onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))} /></FormField></FormGrid><Button type="submit" disabled={!canEditInventory || saving}>Confirm Adjustment</Button></FormSection></form><AdjustmentHistory history={history} /></CardBody></Card><Modal open={confirmOpen} onClose={() => !saving && setConfirmOpen(false)} title="Confirm Stock Adjustment?" description="This will set the product stock to the new quantity." footer={<><Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={saving}>Cancel</Button><Button onClick={confirm} disabled={saving}>{saving ? 'Saving…' : 'Apply Adjustment'}</Button></>} /></div>
}

function AdjustmentHistory({ history }) { if (!history.length) return <p className="inventory-empty">No adjustments recorded for the selected product.</p>; return <ul className="inventory-history">{history.map((entry) => <li key={entry.id} className="inventory-history__item"><strong>{entry.reason || entry.notes}</strong><span>Qty: {entry.quantity} · Prev: {entry.previousStock} → New: {entry.newStock}</span><small>{new Date(entry.date).toLocaleString('en-IN')}</small></li>)}</ul> }
