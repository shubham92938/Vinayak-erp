import { useCallback, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { errorMessage } from '../../../core/api/firmApi'
import { loadResource } from '../../../core/firmResources'
import { createPaymentOutRemote, listPaymentsOutRemote } from '../../../core/api/financeApi'
import useFirmQuery from '../../../hooks/useFirmQuery'
import useFirmResource from '../../../hooks/useFirmResource'
import { listPurchasesRemote } from '../../purchases/services/purchaseApiService'
import { Button, Card, CardBody, Select, useToast } from '../../../components/ui'
import { FormActions, FormField, FormGrid, FormInput, FormSection, FormTextarea } from '../../../components/forms'
import { DataTable } from '../../../components/data-table'
import { formatMoney, formatDate } from '../../sales/components/saleUtils'
import '../styles/paymentOut.css'

const MODES = ['Cash', 'Bank Transfer', 'UPI / Digital Wallet', 'Cheque']

export default function PaymentOutPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canRecord = hasModulePermission(currentUser, 'Payment Out', 'create')
  const { items: vendors } = useFirmResource('vendors')
  const { items: accounts } = useFirmResource('accounts')
  const fetchPurchases = useCallback((firmId) => listPurchasesRemote(firmId, {}), [])
  const { data: purchases = [], refresh: refreshPurchases } = useFirmQuery(fetchPurchases, [], { initialData: [] })
  const vendorId = new URLSearchParams(location.search).get('vendorId') ?? ''
  const fetchPayments = useCallback((firmId) => listPaymentsOutRemote(firmId, vendorId ? { vendorId } : {}), [vendorId])
  const { data: payments = [], loading, error, refresh } = useFirmQuery(fetchPayments, [vendorId], { initialData: [] })
  const [form, setForm] = useState({ vendorId, purchaseId: '', accountId: '', amount: '', date: new Date().toISOString().slice(0, 10), mode: 'Cash', notes: '' })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const activeAccounts = accounts.filter((account) => String(account.status).toLowerCase() !== 'inactive')
  const unpaid = purchases.filter((purchase) => purchase.status !== 'Cancelled' && Number(purchase.due ?? 0) > 0 && (!form.vendorId || purchase.vendorId === form.vendorId))
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const submit = async (event) => {
    event.preventDefault(); setFormError('')
    if (!currentFirmId || saving || !canRecord) return
    if (!form.vendorId || !form.purchaseId || !form.accountId || Number(form.amount) <= 0) { setFormError('Select a vendor, purchase, account and a positive amount.'); return }
    setSaving(true)
    try {
      await createPaymentOutRemote(currentFirmId, { vendorId: form.vendorId, purchaseId: form.purchaseId, accountId: form.accountId, amount: Number(form.amount), paymentDate: `${form.date}T00:00:00.000Z`, mode: form.mode, notes: form.notes })
      await Promise.all([
        refresh(),
        refreshPurchases(),
        loadResource('vendors', { force: true }).catch(() => undefined),
        loadResource('accounts', { force: true }).catch(() => undefined),
      ])
      toast.success('Payment recorded')
      setForm((current) => ({ ...current, purchaseId: '', amount: '', notes: '' }))
    } catch (cause) { setFormError(errorMessage(cause, 'Could not record payment')) } finally { setSaving(false) }
  }
  const vendorById = Object.fromEntries(vendors.map((vendor) => [vendor.id, vendor]))
  const purchaseById = Object.fromEntries(purchases.map((purchase) => [purchase.id, purchase]))
  const accountById = Object.fromEntries(accounts.map((account) => [account.id, account]))
  const columns = [
    { id: 'date', header: 'Date', accessor: 'date', width: '110px', cell: (row) => formatDate(row.date) },
    { id: 'number', header: 'Payment', accessor: 'number', width: '130px' },
    { id: 'purchase', header: 'Purchase', accessor: (row) => purchaseById[row.purchaseId]?.number ?? row.purchaseId ?? '—', width: '140px' },
    { id: 'vendor', header: 'Vendor', accessor: (row) => vendorById[row.vendorId]?.name ?? row.vendorId ?? '—', width: '160px' },
    { id: 'amount', header: 'Amount', accessor: 'amount', align: 'right', cell: (row) => formatMoney(row.amount) },
    { id: 'mode', header: 'Mode', accessor: 'mode', width: '130px' },
    { id: 'account', header: 'Account', accessor: (row) => accountById[row.accountId]?.name ?? row.accountId ?? '—', width: '150px' },
    { id: 'notes', header: 'Notes', accessor: 'notes', minWidth: '180px' },
  ]
  return <div className="payment-out-page"><header className="payment-out-header"><div className="payment-out-header__top"><div className="payment-out-header__text"><p className="payment-out-header__eyebrow"><span aria-hidden="true">#</span> Payment Out</p><h1 className="payment-out-header__title">Payments Made</h1><p className="payment-out-header__description">Record payments to vendors. The server updates payable and account balances.</p></div><Button variant="secondary" onClick={() => navigate('../balance')}>Account Balances</Button></div></header>{error && <p className="payment-out-load-error" role="alert">Could not load payments: {errorMessage(error)}</p>}{loading && <p className="payment-out-loading" role="status">Loading payments…</p>}<Card><CardBody><form onSubmit={submit} noValidate><FormSection title="Record Payment"><FormGrid><FormField label="Vendor" required><Select value={form.vendorId} onChange={(event) => { update('vendorId', event.target.value); update('purchaseId', '') }} options={[{ value: '', label: 'Select vendor' }, ...vendors.map((vendor) => ({ value: vendor.id, label: vendor.name }))]} disabled={saving} /></FormField><FormField label="Purchase" required><Select value={form.purchaseId} onChange={(event) => update('purchaseId', event.target.value)} options={[{ value: '', label: 'Select purchase' }, ...unpaid.map((purchase) => ({ value: purchase.id, label: `${purchase.number} · Due ${formatMoney(purchase.due)}` }))]} disabled={saving} /></FormField><FormField label="Account" required><Select value={form.accountId} onChange={(event) => update('accountId', event.target.value)} options={[{ value: '', label: 'Select account' }, ...activeAccounts.map((account) => ({ value: account.id, label: account.name }))]} disabled={saving} /></FormField><FormField label="Amount" required><FormInput type="number" min="0.01" step="0.01" value={form.amount} onChange={(event) => update('amount', event.target.value)} disabled={saving} /></FormField><FormField label="Payment Date" required><FormInput type="date" value={form.date} onChange={(event) => update('date', event.target.value)} disabled={saving} /></FormField><FormField label="Mode"><Select value={form.mode} onChange={(event) => update('mode', event.target.value)} options={MODES.map((mode) => ({ value: mode, label: mode }))} disabled={saving} /></FormField></FormGrid><FormField label="Notes"><FormTextarea value={form.notes} onChange={(event) => update('notes', event.target.value)} disabled={saving} /></FormField>{formError && <p className="form-error" role="alert">{formError}</p>}<FormActions><Button type="submit" disabled={!canRecord || saving}>{saving ? 'Saving…' : 'Record Payment'}</Button></FormActions></FormSection></form></CardBody></Card><Card><CardBody><DataTable data={payments} columns={columns} getRowId={(row) => row.id} loading={loading} minWidth={900} /></CardBody></Card></div>
}
