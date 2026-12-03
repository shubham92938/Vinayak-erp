import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getWorkspaceRoutePath } from '../../../config/navigation'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { errorMessage } from '../../../core/api/firmApi'
import useFirmResource from '../../../hooks/useFirmResource'
import { loadResource } from '../../../core/firmResources'
import { Button, Card, CardBody, Select, useToast } from '../../../components/ui'
import { FormField, FormGrid, FormInput, FormSection } from '../../../components/forms'
import { createTransfer } from '../services/inventoryService'
import '../styles/inventory.css'

export default function StockTransferPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canTransfer = hasModulePermission(currentUser, 'Inventory', 'create')
  const { items: products, loading } = useFirmResource('products')
  const [form, setForm] = useState({ fromProductId: '', toProductId: '', quantity: '', notes: '' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const submit = async (event) => {
    event.preventDefault()
    const next = {}
    if (!form.fromProductId) next.fromProductId = 'Select the source product'
    if (!form.toProductId) next.toProductId = 'Select the destination product'
    if (form.fromProductId && form.fromProductId === form.toProductId) next.toProductId = 'Choose a different destination product'
    if (!form.quantity || Number(form.quantity) <= 0) next.quantity = 'Enter a quantity greater than 0'
    setErrors(next)
    if (Object.keys(next).length || !currentFirmId || saving) return
    setSaving(true)
    try {
      await createTransfer(currentFirmId, { fromProductId: form.fromProductId, toProductId: form.toProductId, quantity: Number(form.quantity), notes: form.notes.trim() })
      await loadResource('products', { force: true })
      toast.success('Stock transferred')
      setForm((current) => ({ ...current, quantity: '', notes: '' }))
    } catch (cause) { toast.error(errorMessage(cause, 'Could not transfer stock')) } finally { setSaving(false) }
  }
  return <div className="inventory-page"><header className="inventory-header"><div className="inventory-header__top"><div className="inventory-header__text"><p className="inventory-header__eyebrow"><span aria-hidden="true">#</span> Stock Transfers</p><h1 className="inventory-header__title">Transfer Stock</h1><p className="inventory-header__description">Move stock between two products in the selected firm.</p></div><Button size="sm" variant="secondary" onClick={() => navigate(getWorkspaceRoutePath(currentFirmId, '/inventory'))}>Back to Inventory</Button></div></header><Card className="inventory-card"><CardBody><form className="inventory-form" onSubmit={submit} noValidate><FormSection><FormGrid><FormField label="Source Product" error={errors.fromProductId} required><Select value={form.fromProductId} onChange={(event) => update('fromProductId', event.target.value)} options={products.map((product) => ({ value: product.id, label: `${product.name} (${product.quantity ?? 0})` }))} placeholder={loading ? 'Loading products…' : 'Select source product'} disabled={loading || saving} /></FormField><FormField label="Destination Product" error={errors.toProductId} required><Select value={form.toProductId} onChange={(event) => update('toProductId', event.target.value)} options={products.map((product) => ({ value: product.id, label: `${product.name} (${product.quantity ?? 0})` }))} placeholder={loading ? 'Loading products…' : 'Select destination product'} disabled={loading || saving} /></FormField><FormField label="Quantity" error={errors.quantity} required><FormInput type="number" min="0.01" step="any" value={form.quantity} onChange={(event) => update('quantity', event.target.value)} disabled={saving} /></FormField><FormField label="Notes"><FormInput value={form.notes} onChange={(event) => update('notes', event.target.value)} disabled={saving} /></FormField></FormGrid><Button type="submit" disabled={!canTransfer || saving || loading}>{saving ? 'Transferring…' : 'Transfer Stock'}</Button></FormSection></form></CardBody></Card></div>
}
