import { useCallback, useMemo, useState } from 'react'
import { Button, Card, CardBody, ConfirmDialog, Modal, Select, useToast } from '../../../components/ui'
import { FormActions, FormField, FormGrid, FormInput, FormSection, FormTextarea } from '../../../components/forms'
import { DataTable } from '../../../components/data-table'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { errorMessage } from '../../../core/api/firmApi'
import { loadResource } from '../../../core/firmResources'
import { cancelExpenseRemote, createExpenseRemote, listExpensesRemote, updateExpenseRemote } from '../../../core/api/financeApi'
import useFirmQuery from '../../../hooks/useFirmQuery'
import useFirmResource from '../../../hooks/useFirmResource'
import '../styles/expenses.css'

const TYPES = ['Operational', 'Travel', 'Salary', 'Utilities', 'Misc', 'Other']
const MODES = ['Cash', 'Bank Transfer', 'UPI / Digital Wallet']

export default function ExpensesPage() {
  const toast = useToast()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canCreate = hasModulePermission(currentUser, 'Expenses', 'create')
  const canEdit = hasModulePermission(currentUser, 'Expenses', 'edit')
  const canDelete = hasModulePermission(currentUser, 'Expenses', 'delete')
  const [filters, setFilters] = useState({ search: '', type: 'all', status: 'all' })
  const fetchExpenses = useCallback((firmId) => listExpensesRemote(firmId, { search: filters.search, type: filters.type !== 'all' ? filters.type : undefined, status: filters.status !== 'all' ? filters.status : undefined }), [filters])
  const { data: allExpenses = [], loading, error, refresh, setData } = useFirmQuery(fetchExpenses, [filters], { initialData: [] })
  const { items: accounts } = useFirmResource('accounts')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [saving, setSaving] = useState(false)
  const expenses = useMemo(() => allExpenses.filter((expense) => (filters.type === 'all' || expense.type === filters.type) && (filters.status === 'all' || String(expense.status).toLowerCase() === filters.status.toLowerCase())), [allExpenses, filters])
  const save = async (data) => {
    if (!currentFirmId || saving) return
    setSaving(true)
    try {
      const result = editing ? await updateExpenseRemote(currentFirmId, editing.id, data) : await createExpenseRemote(currentFirmId, data)
      setData((rows) => editing ? rows.map((row) => row.id === result.id ? result : row) : [result, ...rows])
      if (!editing) void loadResource('accounts', { force: true }).catch(() => undefined)
      toast.success(editing ? 'Expense updated' : 'Expense recorded')
      setFormOpen(false); setEditing(null)
    } catch (cause) { toast.error(errorMessage(cause, 'Could not save expense')); throw cause } finally { setSaving(false) }
  }
  const cancel = async () => {
    if (!currentFirmId || !cancelTarget || saving) return
    setSaving(true)
    try { await cancelExpenseRemote(currentFirmId, cancelTarget.id); setData((rows) => rows.map((row) => row.id === cancelTarget.id ? { ...row, status: 'Cancelled' } : row)); void loadResource('accounts', { force: true }).catch(() => undefined); toast.success('Expense cancelled'); setCancelTarget(null) } catch (cause) { toast.error(errorMessage(cause, 'Could not cancel expense')) } finally { setSaving(false) }
  }
  const columns = [
    { id: 'date', header: 'Date', accessor: 'date', width: '110px', cell: (row) => new Date(row.date).toLocaleDateString('en-IN') },
    { id: 'number', header: 'Expense ID', accessor: 'number', width: '120px' },
    { id: 'type', header: 'Type', accessor: 'type', width: '130px' },
    { id: 'category', header: 'Category', accessor: 'category', width: '130px' },
    { id: 'description', header: 'Description', accessor: 'description', minWidth: '220px' },
    { id: 'amount', header: 'Amount', accessor: 'amount', align: 'right', cell: (row) => formatMoney(row.amount) },
    { id: 'status', header: 'Status', accessor: 'status', width: '110px' },
    { id: 'actions', header: 'Actions', width: '150px', sortable: false, cell: (row) => <div className="expenses-actions">{canEdit && row.status !== 'Cancelled' && <Button size="sm" variant="ghost" onClick={() => { setEditing(row); setFormOpen(true) }}>Edit</Button>}{canDelete && row.status !== 'Cancelled' && <Button size="sm" variant="ghost" onClick={() => setCancelTarget(row)}>Cancel</Button>}</div> },
  ]
  return <div className="expenses-page"><header className="expenses-header"><div><p className="expenses-header__eyebrow">Finance</p><h1 className="expenses-header__title">Expenses</h1><p className="expenses-header__description">Record expenses against an account. Cancelled records remain visible.</p></div><div className="expenses-header__actions">{canCreate && <Button onClick={() => { setEditing(null); setFormOpen(true) }}>New Expense</Button>}<Button variant="secondary" onClick={refresh} disabled={loading}>Refresh</Button></div></header>{error && <p className="expenses-load-error" role="alert">Could not load expenses: {errorMessage(error)}</p>}{loading && <p className="expenses-loading" role="status">Loading expenses…</p>}<Card><CardBody><div className="expenses-filter-row"><input placeholder="Search expenses" value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} /><select value={filters.type} onChange={(event) => setFilters((current) => ({ ...current, type: event.target.value }))}><option value="all">All types</option>{TYPES.map((type) => <option key={type}>{type}</option>)}</select><select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}><option value="all">All statuses</option><option value="active">Active</option><option value="cancelled">Cancelled</option></select></div><DataTable data={expenses} columns={columns} getRowId={(row) => row.id} loading={loading} minWidth={950} /></CardBody></Card><ExpenseForm key={editing?.id ?? (formOpen ? 'new' : 'closed')} open={formOpen} expense={editing} accounts={accounts} saving={saving} onClose={() => !saving && (setFormOpen(false), setEditing(null))} onSubmit={save} /><ConfirmDialog open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} onConfirm={cancel} loading={saving} title="Cancel expense?" description={`${cancelTarget?.number ?? ''} will be cancelled and the account movement will be reversed by the server.`} confirmLabel="Cancel Expense" tone="danger" /></div>
}

function ExpenseForm({ open, expense, accounts, saving, onClose, onSubmit }) {
  const [form, setForm] = useState(() => ({ type: 'Operational', category: '', description: '', amount: '', mode: 'Cash', accountId: '', expenseDate: new Date().toISOString().slice(0, 10), notes: '', ...(expense ?? {}) }))
  const [error, setError] = useState('')
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const submit = async (event) => { event.preventDefault(); setError(''); if (!form.type || (!expense && Number(form.amount) <= 0) || !form.accountId) { setError('Type, account, and a positive amount are required.'); return } try { await onSubmit(expense ? { type: form.type, category: form.category, description: form.description, mode: form.mode, notes: form.notes } : { ...form, amount: Number(form.amount) }) } catch (cause) { setError(errorMessage(cause)) } }
  return <Modal open={open} onClose={onClose} title={expense ? 'Edit Expense' : 'New Expense'} size="lg"><form onSubmit={submit} noValidate>{error && <p className="form-error" role="alert">{error}</p>}<FormSection><FormGrid><FormField label="Type" required><Select value={form.type} onChange={(event) => update('type', event.target.value)} options={TYPES.map((type) => ({ value: type, label: type }))} disabled={saving} /></FormField><FormField label="Category"><FormInput value={form.category} onChange={(event) => update('category', event.target.value)} disabled={saving} /></FormField><FormField label="Amount" required><FormInput type="number" min="0.01" step="0.01" value={form.amount} onChange={(event) => update('amount', event.target.value)} disabled={Boolean(expense) || saving} /></FormField><FormField label="Account" required><Select value={form.accountId} onChange={(event) => update('accountId', event.target.value)} options={[{ value: '', label: 'Select account' }, ...accounts.map((account) => ({ value: account.id, label: account.name }))]} disabled={Boolean(expense) || saving} /></FormField><FormField label="Date"><FormInput type="date" value={String(form.expenseDate).slice(0, 10)} onChange={(event) => update('expenseDate', event.target.value)} disabled={Boolean(expense) || saving} /></FormField><FormField label="Mode"><Select value={form.mode} onChange={(event) => update('mode', event.target.value)} options={MODES.map((mode) => ({ value: mode, label: mode }))} disabled={saving} /></FormField></FormGrid><FormField label="Description"><FormTextarea value={form.description} onChange={(event) => update('description', event.target.value)} disabled={saving} /></FormField><FormField label="Notes"><FormTextarea value={form.notes} onChange={(event) => update('notes', event.target.value)} disabled={saving} /></FormField><FormActions><Button type="button" variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Expense'}</Button></FormActions></FormSection></form></Modal>
}

function formatMoney(value) { return `₹${Number(value ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}` }
