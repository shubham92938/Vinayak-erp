import { useState } from 'react'
import { Button, Modal, Select, useToast } from '../../../components/ui'
import { FormActions, FormField, FormGrid, FormInput, FormSection } from '../../../components/forms'
import { useFirmContext } from '../../../context/hooks'
import { errorMessage } from '../../../core/api/firmApi'
import useFirmResource from '../../../hooks/useFirmResource'
import '../styles/inventory.css'

export default function StockForm({ mode, onClose, onSubmit }) {
  const toast = useToast()
  const { currentFirmId } = useFirmContext()
  const { items: products, loading } = useFirmResource('products')
  const [form, setForm] = useState({ productId: '', quantity: '', referenceType: '', referenceId: '', notes: '' })
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const validate = () => {
    const next = {}
    if (!form.productId) next.productId = 'Select a product'
    if (!form.quantity || Number(form.quantity) <= 0) next.quantity = 'Enter a quantity greater than 0'
    if (!form.notes.trim()) next.notes = 'Enter a reason'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submit = async (event) => {
    event.preventDefault()
    if (isSubmitting || !currentFirmId || !validate()) return
    setIsSubmitting(true)
    try {
      await onSubmit({
        productId: form.productId,
        quantity: Number(form.quantity),
        referenceType: form.referenceType.trim() || undefined,
        referenceId: form.referenceId.trim() || undefined,
        notes: form.notes.trim(),
      })
      toast.success(mode === 'stock-in' ? 'Stock In recorded' : 'Stock Out recorded')
      onClose()
    } catch (cause) {
      toast.error(errorMessage(cause, 'Could not save stock movement'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal open onClose={() => !isSubmitting && onClose()} title={mode === 'stock-in' ? 'Record Stock In' : 'Record Stock Out'} description="Log a physical stock movement. The server updates the product quantity." size="md" footer={<FormActions><Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button><Button type="submit" form="stock-movement-form" disabled={isSubmitting || loading}>{isSubmitting ? 'Saving…' : 'Save Movement'}</Button></FormActions>}>
      <form id="stock-movement-form" className="inventory-form" onSubmit={submit} noValidate>
        <FormSection><FormGrid>
          <FormField label="Product" error={errors.productId} required><Select value={form.productId} onChange={(event) => setForm((current) => ({ ...current, productId: event.target.value }))} options={products.map((product) => ({ value: product.id, label: `${product.name} (${product.code})` }))} placeholder={loading ? 'Loading products…' : 'Select product'} disabled={loading || isSubmitting} /></FormField>
          <FormField label="Quantity" error={errors.quantity} required><FormInput type="number" min="0.01" step="any" value={form.quantity} onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))} disabled={isSubmitting} /></FormField>
          <FormField label="Reference Type"><FormInput value={form.referenceType} onChange={(event) => setForm((current) => ({ ...current, referenceType: event.target.value }))} placeholder="purchase, sale, manual" disabled={isSubmitting} /></FormField>
          <FormField label="Reference ID"><FormInput value={form.referenceId} onChange={(event) => setForm((current) => ({ ...current, referenceId: event.target.value }))} disabled={isSubmitting} /></FormField>
          <FormField label="Reason" error={errors.notes} required><FormInput value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} placeholder={mode === 'stock-in' ? 'Received stock' : 'Stock issued'} disabled={isSubmitting} /></FormField>
        </FormGrid></FormSection>
      </form>
    </Modal>
  )
}
