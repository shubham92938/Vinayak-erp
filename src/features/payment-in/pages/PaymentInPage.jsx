import { useCallback, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { errorMessage } from '../../../core/api/firmApi'
import { loadResource } from '../../../core/firmResources'
import { createPaymentInRemote, listPaymentsInRemote } from '../../../core/api/financeApi'
import useFirmQuery from '../../../hooks/useFirmQuery'
import useFirmResource from '../../../hooks/useFirmResource'
import useCustomers from '../../customers/hooks/useCustomers'
import useSales from '../../sales/hooks/useSales'
import { Button, Card, CardBody, Select, useToast } from '../../../components/ui'
import { FormActions, FormField, FormGrid, FormInput, FormSection, FormTextarea } from '../../../components/forms'
import { DataTable } from '../../../components/data-table'
import { formatMoney, formatDate } from '../../../features/sales/components/saleUtils'
import '../styles/paymentIn.css'

const MODES = ['Cash', 'Bank Transfer', 'UPI / Digital Wallet', 'Cheque']

export default function PaymentInPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canRecordPayment = hasModulePermission(currentUser, 'Payment In', 'create')
  const { allCustomers: customers } = useCustomers()
  const { allSales: sales, refresh: refreshSales } = useSales({})
  const { items: accounts } = useFirmResource('accounts')
  const queryCustomerId = new URLSearchParams(location.search).get('customerId') ?? ''
  const fetchPayments = useCallback((firmId) => listPaymentsInRemote(firmId, queryCustomerId ? { customerId: queryCustomerId } : {}), [queryCustomerId])
  const { data: payments = [], loading, error, refresh } = useFirmQuery(fetchPayments, [queryCustomerId], { initialData: [] })
  const [form, setForm] = useState({ customerId: queryCustomerId, invoiceId: '', date: new Date().toISOString().slice(0, 10), amount: '', mode: 'Cash', accountId: '', notes: '' })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const activeAccounts = accounts.filter((account) => String(account.status).toLowerCase() !== 'inactive')
  const unpaidSales = sales.filter((sale) => Number(sale.due ?? 0) > 0 && sale.status !== 'Cancelled' && (!form.customerId || sale.customerId === form.customerId))
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    if (saving || !currentFirmId || !canRecordPayment) return
    if (!form.customerId || !form.invoiceId || !form.accountId || Number(form.amount) <= 0) { setFormError('Select a customer, invoice, account and a positive amount.'); return }
    setSaving(true)
    try {
      await createPaymentInRemote(currentFirmId, { customerId: form.customerId, invoiceId: form.invoiceId, accountId: form.accountId, amount: Number(form.amount), paymentDate: `${form.date}T00:00:00.000Z`, mode: form.mode, notes: form.notes })
      await Promise.all([
        refresh(),
        refreshSales(),
        loadResource('customers', { force: true }).catch(() => undefined),
        loadResource('accounts', { force: true }).catch(() => undefined),
      ])
      toast.success('Payment recorded')
      setForm((current) => ({ ...current, invoiceId: '', amount: '', notes: '' }))
    } catch (cause) { setFormError(errorMessage(cause, 'Could not record payment')) } finally { setSaving(false) }
  }
  const saleById = Object.fromEntries(sales.map((sale) => [sale.id, sale]))
  const customerById = Object.fromEntries(customers.map((customer) => [customer.id, customer]))
  const accountById = Object.fromEntries(accounts.map((account) => [account.id, account]))
  const columns = [
    { id: 'date', header: 'Date', accessor: 'date', width: '110px', cell: (row) => formatDate(row.date) },
    { id: 'number', header: 'Receipt', accessor: 'number', width: '130px' },
    { id: 'invoice', header: 'Invoice', accessor: (row) => saleById[row.invoiceId]?.number ?? row.invoiceId ?? '—', width: '140px' },
    { id: 'customer', header: 'Customer', accessor: (row) => customerById[row.customerId]?.name ?? row.customerId ?? '—', width: '160px' },
    { id: 'amount', header: 'Amount', accessor: 'amount', align: 'right', cell: (row) => formatMoney(row.amount) },
    { id: 'mode', header: 'Mode', accessor: 'mode', width: '130px' },
    { id: 'account', header: 'Account', accessor: (row) => accountById[row.accountId]?.name ?? row.accountId ?? '—', width: '150px' },
    { id: 'notes', header: 'Notes', accessor: 'notes', minWidth: '180px' },
  ]
  return <div className="payment-in-page"><header className="payment-in-header"><div className="payment-in-header__top"><div className="payment-in-header__text"><p className="payment-in-header__eyebrow"><span aria-hidden="true">#</span> Payment In</p><h1 className="payment-in-header__title">Payments Received</h1><p className="payment-in-header__description">Record customer payments. The server updates the sale and account balances.</p></div><Button variant="secondary" onClick={() => navigate('../balance')}>Account Balances</Button></div></header>{error && <p className="payment-in-load-error" role="alert">Could not load payments: {errorMessage(error)}</p>}{loading && <p className="payment-in-loading" role="status">Loading payments…</p>}<Card><CardBody><form onSubmit={submit} noValidate><FormSection title="Record Payment"><FormGrid><FormField label="Customer" required><Select value={form.customerId} onChange={(event) => { update('customerId', event.target.value); update('invoiceId', '') }} options={[{ value: '', label: 'Select customer' }, ...customers.map((customer) => ({ value: customer.id, label: customer.name }))]} disabled={saving} /></FormField><FormField label="Invoice" required><Select value={form.invoiceId} onChange={(event) => update('invoiceId', event.target.value)} options={[{ value: '', label: 'Select invoice' }, ...unpaidSales.map((sale) => ({ value: sale.id, label: `${sale.number} · Due ${formatMoney(sale.due)}` }))]} disabled={saving} /></FormField><FormField label="Account" required><Select value={form.accountId} onChange={(event) => update('accountId', event.target.value)} options={[{ value: '', label: 'Select account' }, ...activeAccounts.map((account) => ({ value: account.id, label: account.name }))]} disabled={saving} /></FormField><FormField label="Amount" required><FormInput type="number" min="0.01" step="0.01" value={form.amount} onChange={(event) => update('amount', event.target.value)} disabled={saving} /></FormField><FormField label="Payment Date" required><FormInput type="date" value={form.date} onChange={(event) => update('date', event.target.value)} disabled={saving} /></FormField><FormField label="Mode"><Select value={form.mode} onChange={(event) => update('mode', event.target.value)} options={MODES.map((mode) => ({ value: mode, label: mode }))} disabled={saving} /></FormField></FormGrid><FormField label="Notes"><FormTextarea value={form.notes} onChange={(event) => update('notes', event.target.value)} disabled={saving} /></FormField>{formError && <p className="form-error" role="alert">{formError}</p>}<FormActions><Button type="submit" disabled={!canRecordPayment || saving}>{saving ? 'Saving…' : 'Record Payment'}</Button></FormActions></FormSection></form></CardBody></Card><Card><CardBody><DataTable data={payments} columns={columns} getRowId={(row) => row.id} loading={loading} minWidth={900} /></CardBody></Card></div>
}
