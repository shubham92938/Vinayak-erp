import { useCallback, useState } from 'react'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { errorMessage } from '../../../core/api/firmApi'
import { loadResource } from '../../../core/firmResources'
import { createFundTransferRemote, listFundTransfersRemote } from '../../../core/api/financeApi'
import useFirmQuery from '../../../hooks/useFirmQuery'
import useFirmResource from '../../../hooks/useFirmResource'
import { Button, Card, CardBody, Select, useToast } from '../../../components/ui'
import { FormActions, FormField, FormGrid, FormInput, FormSection } from '../../../components/forms'
import { DataTable } from '../../../components/data-table'
import '../styles/fundTransfers.css'

export default function FundTransfersPage() {
  const toast = useToast()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canTransfer = hasModulePermission(currentUser, 'Fund Transfers', 'create')
  const { items: accounts } = useFirmResource('accounts')
  const fetchTransfers = useCallback((firmId) => listFundTransfersRemote(firmId, {}), [])
  const { data: transfers = [], loading, error, refresh } = useFirmQuery(fetchTransfers, [], { initialData: [] })
  const [form, setForm] = useState({ fromAccountId: '', toAccountId: '', amount: '', transferDate: new Date().toISOString().slice(0, 10), notes: '' })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const submit = async (event) => {
    event.preventDefault(); setFormError('')
    if (!canTransfer || !currentFirmId || saving) return
    if (!form.fromAccountId || !form.toAccountId || form.fromAccountId === form.toAccountId || Number(form.amount) <= 0) { setFormError('Select two different accounts and enter a positive amount.'); return }
    setSaving(true)
    try { await createFundTransferRemote(currentFirmId, { ...form, amount: Number(form.amount), transferDate: `${form.transferDate}T00:00:00.000Z` }); await Promise.all([refresh(), loadResource('accounts', { force: true }).catch(() => undefined)]); toast.success('Fund transfer recorded'); setForm((current) => ({ ...current, amount: '', notes: '' })) } catch (cause) { setFormError(errorMessage(cause, 'Could not complete transfer')) } finally { setSaving(false) }
  }
  const name = (id) => accounts.find((account) => account.id === id)?.name ?? id ?? '—'
  const columns = [
    { id: 'date', header: 'Date', accessor: 'date', width: '110px', cell: (row) => row.date ? new Date(row.date).toLocaleDateString('en-IN') : '—' },
    { id: 'number', header: 'Transaction', accessor: 'number', width: '130px' },
    { id: 'from', header: 'From', accessor: (row) => name(row.fromAccountId), width: '180px' },
    { id: 'to', header: 'To', accessor: (row) => name(row.toAccountId), width: '180px' },
    { id: 'amount', header: 'Amount', accessor: 'amount', align: 'right', cell: (row) => money(row.amount) },
    { id: 'notes', header: 'Notes', accessor: 'notes', minWidth: '200px' },
  ]
  return <div className="fund-transfers-page"><Card className="fund-transfers-card"><CardBody><h3 className="fund-transfers-title">New Fund Transfer</h3><form onSubmit={submit} noValidate><FormSection><FormGrid><FormField label="From Account" required><Select value={form.fromAccountId} onChange={(event) => update('fromAccountId', event.target.value)} options={[{ value: '', label: 'Select source account' }, ...accounts.map((account) => ({ value: account.id, label: account.name }))]} disabled={saving} /></FormField><FormField label="To Account" required><Select value={form.toAccountId} onChange={(event) => update('toAccountId', event.target.value)} options={[{ value: '', label: 'Select destination account' }, ...accounts.map((account) => ({ value: account.id, label: account.name }))]} disabled={saving} /></FormField><FormField label="Amount" required><FormInput type="number" min="0.01" step="0.01" value={form.amount} onChange={(event) => update('amount', event.target.value)} disabled={saving} /></FormField><FormField label="Transfer Date"><FormInput type="date" value={form.transferDate} onChange={(event) => update('transferDate', event.target.value)} disabled={saving} /></FormField><FormField label="Notes"><FormInput value={form.notes} onChange={(event) => update('notes', event.target.value)} disabled={saving} /></FormField></FormGrid>{formError && <p className="form-error" role="alert">{formError}</p>}<FormActions><Button type="submit" disabled={!canTransfer || saving}>{saving ? 'Saving…' : 'Transfer Fund'}</Button></FormActions></FormSection></form></CardBody></Card><Card className="fund-transfers-history"><CardBody><div className="fund-transfers-title-row"><h3 className="fund-transfers-title">Transfer History</h3><Button variant="secondary" onClick={refresh} disabled={loading}>Refresh</Button></div>{error && <p role="alert">{errorMessage(error)}</p>}<DataTable data={transfers} columns={columns} getRowId={(row) => row.id} loading={loading} minWidth={800} /></CardBody></Card></div>
}
function money(value) { return `₹${Number(value ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}` }
