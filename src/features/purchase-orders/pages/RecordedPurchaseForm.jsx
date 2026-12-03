import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../../../components/ui'
import { useFirmContext } from '../../../context/hooks'
import { errorMessage } from '../../../core/api/firmApi'
import useFirmResource from '../../../hooks/useFirmResource'
import { createPurchaseOrderRemote } from '../services/purchaseOrderApiService'
import { formatMoney } from '../../sales/components/saleUtils'
import '../../sales/components/recordedOrderForm.css'
import '../styles/purchaseOrders.css'

function today() {
  return new Date().toISOString().slice(0, 10)
}

const EMPTY_ROW = { productId: '', qty: 1, price: 0, taxPct: 0 }

export default function RecordedPurchaseForm() {
  const navigate = useNavigate()
  const toast = useToast()
  const { currentFirmId } = useFirmContext()
  const { items: vendors, loading: vendorsLoading, error: vendorsError } = useFirmResource('vendors')
  const { items: products, loading: productsLoading, error: productsError } = useFirmResource('products')
  const [form, setForm] = useState({ date: today(), expectedDelivery: '', vendorId: '', notes: '' })
  const [rows, setRows] = useState([])
  const [saving, setSaving] = useState(false)

  const updateForm = (field, value) => setForm((current) => ({ ...current, [field]: value }))
  const updateRow = (index, field, value) => setRows((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: value } : row))
  const addRow = () => setRows((current) => [...current, { ...EMPTY_ROW }])
  const removeRow = (index) => setRows((current) => current.filter((_row, rowIndex) => rowIndex !== index))

  const subtotal = rows.reduce((sum, row) => sum + Number(row.qty || 0) * Number(row.price || 0), 0)
  const tax = rows.reduce((sum, row) => sum + Number(row.qty || 0) * Number(row.price || 0) * Number(row.taxPct || 0) / 100, 0)

  const submit = async (event) => {
    event.preventDefault()
    if (saving) return
    if (!currentFirmId) {
      toast.error('Select a firm before creating a purchase order')
      return
    }
    if (!form.vendorId) {
      toast.error('Select a vendor')
      return
    }
    if (rows.length === 0 || rows.some((row) => !row.productId || Number(row.qty) <= 0)) {
      toast.error('Add at least one product with a valid quantity')
      return
    }

    setSaving(true)
    try {
      await createPurchaseOrderRemote(currentFirmId, {
        vendorId: form.vendorId,
        orderDate: `${form.date}T00:00:00.000Z`,
        items: rows.map((row) => ({
          productId: row.productId,
          quantity: Number(row.qty),
          price: Number(row.price),
          taxPct: Number(row.taxPct || 0),
        })),
        expectedDelivery: form.expectedDelivery ? `${form.expectedDelivery}T23:59:59.000Z` : undefined,
        notes: form.notes,
      })
      toast.success('Purchase order created')
      navigate('../purchase-orders')
    } catch (cause) {
      toast.error(errorMessage(cause, 'Could not create purchase order'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="recorded-purchase-page">
      <div className="recorded-purchase-page__titlebar">
        <button type="button" className="recorded-back-button" onClick={() => navigate('../purchase-orders')}>← Back</button>
        <h1>Create Purchase Order</h1>
      </div>
      <form onSubmit={submit} className="recorded-purchase-form">
        {(vendorsError || productsError) && <div className="recorded-order-form-error" role="alert">Could not load purchase data: {errorMessage(vendorsError ?? productsError)}</div>}
        <div className="recorded-purchase-grid">
          <Field label="Order Date" required><input type="date" value={form.date} onChange={(event) => updateForm('date', event.target.value)} disabled={saving} /></Field>
          <Field label="Expected Delivery"><input type="date" value={form.expectedDelivery} onChange={(event) => updateForm('expectedDelivery', event.target.value)} disabled={saving} /></Field>
          <Field label="Vendor" required><select value={form.vendorId} onChange={(event) => updateForm('vendorId', event.target.value)} disabled={saving || vendorsLoading}><option value="">{vendorsLoading ? 'Loading vendors…' : vendors.length === 0 ? 'No vendors available' : 'Select vendor'}</option>{vendors.filter((vendor) => String(vendor.status).toLowerCase() !== 'inactive').map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}{vendor.code ? ` · ${vendor.code}` : ''}</option>)}</select></Field>
        </div>
        <PurchaseItems rows={rows} products={products} onAdd={addRow} onUpdate={updateRow} onRemove={removeRow} disabled={saving || productsLoading} />
        <PurchaseSummary subtotal={subtotal} tax={tax} />
        <Field label="Notes"><textarea rows="3" value={form.notes} onChange={(event) => updateForm('notes', event.target.value)} placeholder="Optional purchase-order notes" disabled={saving} /></Field>
        <div className="recorded-purchase-submit"><button type="submit" className="recorded-primary-button" disabled={saving || vendorsLoading || productsLoading || vendors.length === 0}>{saving ? 'Saving…' : 'Create Purchase Order'}</button></div>
      </form>
    </div>
  )
}

function PurchaseItems({ rows, products, onAdd, onUpdate, onRemove, disabled }) {
  return (
    <div className="recorded-purchase-items">
      <div className="recorded-purchase-items__head"><span>Product</span><span>Quantity</span><span>Price</span><span>Tax</span><span>Total</span><span>Action</span></div>
      {rows.map((row, index) => {
        const product = products.find((item) => item.id === row.productId)
        return <div className="recorded-purchase-items__row" key={`${index}-${row.productId}`}><select value={row.productId} onChange={(event) => { const selected = products.find((item) => item.id === event.target.value); onUpdate(index, 'productId', event.target.value); onUpdate(index, 'price', selected?.buyingPrice ?? 0) }} disabled={disabled}><option value="">Select product...</option>{products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><input type="number" min="1" value={row.qty} onChange={(event) => onUpdate(index, 'qty', event.target.value)} disabled={disabled} /><input type="number" min="0" value={row.price} onChange={(event) => onUpdate(index, 'price', event.target.value)} disabled={disabled} /><input type="number" min="0" value={row.taxPct} onChange={(event) => onUpdate(index, 'taxPct', event.target.value)} disabled={disabled} /><span>{formatMoney(Number(row.qty || 0) * Number(row.price || 0) * (1 + Number(row.taxPct || 0) / 100))}</span><button type="button" className="recorded-delete-button" onClick={() => onRemove(index)} aria-label={`Delete ${product?.name ?? 'item'}`} disabled={disabled}><Trash2 size={13} /></button></div>
      })}
      <button type="button" className="recorded-add-row" onClick={onAdd} disabled={disabled}><Plus size={13} /> Add Product</button>
    </div>
  )
}

function PurchaseSummary({ subtotal, tax }) {
  return <div className="recorded-purchase-summary"><span>Subtotal</span><strong>{formatMoney(subtotal)}</strong><span>Tax</span><strong>{formatMoney(tax)}</strong></div>
}

function Field({ label, children, required }) {
  return <label className="recorded-order-field"><span>{label}{required && <b> *</b>}</span>{children}</label>
}
