import { Plus, RefreshCw, Trash2, Pencil } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Button, ConfirmDialog, Modal, useToast } from '../../components/ui'
import { FormActions, FormField, FormGrid, FormInput, FormTextarea } from '../../components/forms'
import { useAuth, useFirmContext } from '../../context/hooks'
import { hasModulePermission } from '../../core/accessControl'
import { errorMessage } from '../../core/api/firmApi'
import { invalidateResources } from '../../core/firmResources'
import useFirmQuery from '../../hooks/useFirmQuery'
import { createVendorRemote, deleteVendorRemote, listVendorsRemote, updateVendorRemote } from './service'
import './vendors.css'

const EMPTY = { code: '', name: '', contactPerson: '', phone: '', email: '', address: '', gstin: '', openingBalance: '0', status: 'active', notes: '' }

export default function VendorsPage() {
  const toast = useToast()
  const { currentUser, currentFirmId } = useAuthAndFirm()
  const canCreate = hasModulePermission(currentUser, 'Vendors', 'create')
  const canEdit = hasModulePermission(currentUser, 'Vendors', 'edit')
  const canDelete = hasModulePermission(currentUser, 'Vendors', 'delete')
  const fetchVendors = useCallback((firmId) => listVendorsRemote(firmId, { sortBy: 'name', sortOrder: 'asc' }), [])
  const { data: vendors = [], loading, error, refresh, setData } = useFirmQuery(fetchVendors, [], { initialData: [] })
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [remove, setRemove] = useState(null)
  const [saving, setSaving] = useState(false)

  const submit = async (data) => {
    if (!currentFirmId || saving) return
    setSaving(true)
    try {
      const record = editing
        ? await updateVendorRemote(currentFirmId, editing.id, data)
        : await createVendorRemote(currentFirmId, data)
      setData((rows) => editing ? rows.map((row) => row.id === record.id ? record : row) : [record, ...rows])
      invalidateResources('vendors')
      toast.success(editing ? 'Vendor updated' : 'Vendor created')
      setFormOpen(false)
      setEditing(null)
    } catch (cause) {
      toast.error(errorMessage(cause, 'Could not save vendor'))
      throw cause
    } finally {
      setSaving(false)
    }
  }

  const removeVendor = async () => {
    if (!currentFirmId || !remove || saving) return
    setSaving(true)
    try {
      await deleteVendorRemote(currentFirmId, remove.id)
      setData((rows) => rows.filter((row) => row.id !== remove.id))
      invalidateResources('vendors')
      toast.success('Vendor deleted')
      setRemove(null)
    } catch (cause) {
      toast.error(errorMessage(cause, 'Could not delete vendor'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="vendors-page">
      <header className="vendors-header"><div><p className="vendors-eyebrow">Purchase Management</p><h1>Vendors</h1><p>Manage the suppliers used by purchase orders and purchases.</p></div><div className="vendors-actions"><Button variant="secondary" onClick={refresh} disabled={loading}><RefreshCw size={14} /> Refresh</Button>{canCreate && <Button onClick={() => { setEditing(null); setFormOpen(true) }}><Plus size={14} /> Add Vendor</Button>}</div></header>
      {error && <p className="vendors-error" role="alert">{errorMessage(error, 'Could not load vendors')}</p>}
      {loading && <p className="vendors-loading" role="status">Loading vendors…</p>}
      <div className="vendors-table-wrap"><table className="vendors-table"><thead><tr><th>Code</th><th>Name</th><th>Contact</th><th>Phone</th><th>Balance</th><th>Status</th><th>Actions</th></tr></thead><tbody>{vendors.map((vendor) => <tr key={vendor.id}><td>{vendor.code}</td><td><strong>{vendor.name}</strong></td><td>{vendor.contactPerson || '—'}</td><td>{vendor.phone || '—'}</td><td>₹{Number(vendor.currentBalance ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td><td>{String(vendor.status).toLowerCase() === 'inactive' ? 'Inactive' : 'Active'}</td><td><div className="vendors-row-actions">{canEdit && <button type="button" onClick={() => { setEditing(vendor); setFormOpen(true) }} aria-label={`Edit ${vendor.name}`}><Pencil size={14} /></button>}{canDelete && <button type="button" onClick={() => setRemove(vendor)} aria-label={`Delete ${vendor.name}`}><Trash2 size={14} /></button>}</div></td></tr>)}{!loading && vendors.length === 0 && <tr><td colSpan="7" className="vendors-empty">No vendors found.</td></tr>}</tbody></table></div>
      <VendorForm key={editing?.id ?? (formOpen ? 'new' : 'closed')} open={formOpen} vendor={editing} saving={saving} onClose={() => { if (!saving) { setFormOpen(false); setEditing(null) } }} onSubmit={submit} />
      <ConfirmDialog open={Boolean(remove)} onClose={() => setRemove(null)} onConfirm={removeVendor} loading={saving} title="Delete vendor?" description={`${remove?.name ?? ''} will be removed from this firm's vendor list.`} confirmLabel="Delete Vendor" tone="danger" />
    </div>
  )
}

function VendorForm({ open, vendor, saving, onClose, onSubmit }) {
  const [form, setForm] = useState(() => ({ ...EMPTY, ...(vendor ?? {}) }))
  const [error, setError] = useState('')
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!form.name.trim() || !form.code.trim()) {
      setError('Code and name are required.')
      return
    }
    try { await onSubmit({ ...form, openingBalance: Number(form.openingBalance || 0) }) } catch (cause) { setError(errorMessage(cause)) }
  }
  return <Modal open={open} onClose={onClose} title={vendor ? 'Edit Vendor' : 'Add Vendor'} size="lg"><form onSubmit={submit} noValidate>{error && <p className="form-error" role="alert">{error}</p>}<FormGrid><FormField label="Code" required><FormInput value={form.code} onChange={(event) => update('code', event.target.value)} disabled={Boolean(vendor) || saving} /></FormField><FormField label="Name" required><FormInput value={form.name} onChange={(event) => update('name', event.target.value)} disabled={saving} /></FormField><FormField label="Contact Person"><FormInput value={form.contactPerson} onChange={(event) => update('contactPerson', event.target.value)} disabled={saving} /></FormField><FormField label="Phone"><FormInput value={form.phone} onChange={(event) => update('phone', event.target.value)} disabled={saving} /></FormField><FormField label="Email"><FormInput type="email" value={form.email} onChange={(event) => update('email', event.target.value)} disabled={saving} /></FormField><FormField label="GSTIN"><FormInput value={form.gstin} onChange={(event) => update('gstin', event.target.value)} disabled={saving} /></FormField><FormField label="Opening Balance"><FormInput type="number" min="0" step="0.01" value={form.openingBalance} onChange={(event) => update('openingBalance', event.target.value)} disabled={Boolean(vendor) || saving} /></FormField><FormField label="Status"><select value={form.status} onChange={(event) => update('status', event.target.value)} disabled={saving}><option value="active">Active</option><option value="inactive">Inactive</option></select></FormField></FormGrid><FormField label="Address"><FormTextarea value={form.address} onChange={(event) => update('address', event.target.value)} disabled={saving} /></FormField><FormField label="Notes"><FormTextarea value={form.notes} onChange={(event) => update('notes', event.target.value)} disabled={saving} /></FormField><FormActions><Button type="button" variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? 'Saving…' : vendor ? 'Save Changes' : 'Create Vendor'}</Button></FormActions></form></Modal>
}

function useAuthAndFirm() {
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  return { currentUser, currentFirmId }
}
