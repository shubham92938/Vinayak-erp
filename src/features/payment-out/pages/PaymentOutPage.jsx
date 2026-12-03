import { useEffect, useMemo, useState } from 'react'
import { Button, Card, CardBody, Select, useToast } from '../../../components/ui'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { FormActions, FormField, FormGrid, FormInput, FormSection } from '../../../components/forms'
import { DataTable } from '../../../components/data-table'
import { getPaymentsOut, recordPaymentOutFinance, formatMoney, formatDate } from '../../../core/financeStore'
import { getPurchases } from '../../../core/purchaseStore'
import { getAccounts } from '../../../core/store'
import { getExpenses } from '../../expenses/services/expenseService'
import { listAccountsRemote } from '../../transactions/services/transactionApiService'
import {
  createExpenseRemote,
  createPaymentOutRemote,
  listExpensesRemote,
  listPaymentsOutRemote,
  listPurchasesRemote,
} from '../services/paymentOutApiService'
import '../styles/paymentOut.css'

const MODES = [
  { value: 'Cash', label: 'Cash' },
  { value: 'Bank Transfer', label: 'Bank Transfer' },
  { value: 'UPI / Digital Wallet', label: 'UPI / Digital Wallet' },
  { value: 'Cheque', label: 'Cheque' },
]

const EXPENSE_TYPES = ['Rent', 'Travel', 'Internet', 'Telephone', 'Repairs', 'Misc', 'Other']

export default function PaymentOutPage() {
  const toast = useToast()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canRecordPayment = hasModulePermission(currentUser, 'Payment Out', 'create')
  const canViewExpenses = hasModulePermission(currentUser, 'Expenses', 'view')
  const canRecordExpense = hasModulePermission(currentUser, 'Expenses', 'create')
  const [accounts, setAccounts] = useState(() => currentFirmId ? [] : getAccounts())
  const [payments, setPayments] = useState(() => currentFirmId ? [] : getPaymentsOut())
  const [purchases, setPurchases] = useState(() => currentFirmId ? [] : getPurchases())
  const [expenses, setExpenses] = useState(() => currentFirmId ? [] : getExpenses())
  const [loading, setLoading] = useState(Boolean(currentFirmId))
  const [error, setError] = useState(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    if (!currentFirmId) {
      // Preserve the demo/local compatibility path outside a firm workspace.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAccounts(getAccounts())
      setPayments(getPaymentsOut())
      setPurchases(getPurchases())
      setExpenses(getExpenses())
      setError(null)
      setLoading(false)
      return () => { active = false }
    }

    setLoading(true)
    Promise.allSettled([
      listAccountsRemote(currentFirmId),
      listPaymentsOutRemote(currentFirmId),
      listPurchasesRemote(currentFirmId),
      canViewExpenses ? listExpensesRemote(currentFirmId) : Promise.resolve([]),
    ])
      .then((results) => {
        if (!active) return
        const [accountResult, paymentResult, purchaseResult, expenseResult] = results
        const failed = results.find((result) => result.status === 'rejected')
        setAccounts(accountResult.status === 'fulfilled'
          ? accountResult.value.filter((account) => String(account.status ?? 'active').toLowerCase() !== 'inactive')
          : [])
        setPayments(paymentResult.status === 'fulfilled' ? paymentResult.value : [])
        setPurchases(purchaseResult.status === 'fulfilled' ? purchaseResult.value : [])
        setExpenses(expenseResult.status === 'fulfilled' ? expenseResult.value : [])
        setError(failed?.reason ?? null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [canViewExpenses, currentFirmId, version])

  const refresh = () => setVersion((value) => value + 1)
  const expenseRows = expenses.map((expense) => ({
    ...expense,
    id: `expense-${expense.id}`,
    sourceId: expense.id,
    sourceType: 'expense',
    vendorName: expense.type ?? 'Expense',
    notes: expense.description || expense.notes,
    mode: expense.mode ?? '—',
  }))
  const rows = [...payments, ...expenseRows]

  return (
    <div className="payment-out-page">
      {error && <div className="payment-out-load-error" role="alert">Some payment data could not be loaded: {error.message}</div>}
      {loading && <div className="payment-out-loading" role="status">Loading payments…</div>}
      <PaymentOutList payments={rows} accounts={accounts} purchases={purchases} loading={loading} onRefresh={refresh} />
      <PaymentOutForm
        toast={toast}
        canRecordPayment={canRecordPayment}
        canRecordExpense={canRecordExpense}
        currentFirmId={currentFirmId}
        accounts={accounts}
        purchases={purchases}
        onSaved={refresh}
      />
    </div>
  )
}

function PaymentOutList({ payments, accounts, purchases, loading, onRefresh }) {
  const accountLabels = Object.fromEntries(accounts.map((account) => [account.id, account.name]))
  const purchaseLabels = Object.fromEntries(purchases.map((purchase) => [purchase.id, purchase.number]))
  const columns = [
    { id: 'date', header: 'Date', accessor: 'date', width: '110px', cell: (row) => <span className="payment-out-date">{formatDate(row.date ?? row.paymentDate)}</span> },
    { id: 'purchaseId', header: 'Purchase / Expense', accessor: (row) => purchaseLabels[row.purchaseId] ?? row.purchaseId ?? row.vendorName ?? '—', width: '170px' },
    { id: 'vendorName', header: 'Vendor / Expense', accessor: 'vendorName', width: '170px' },
    { id: 'amount', header: 'Amount', accessor: 'amount', width: '110px', align: 'right', cell: (row) => <span className="payment-out-money">{formatMoney(row.amount)}</span> },
    { id: 'mode', header: 'Mode', accessor: 'mode', width: '150px' },
    { id: 'accountId', header: 'Account', accessor: (row) => accountLabels[row.accountId] ?? row.accountId ?? '—', width: '140px' },
    { id: 'notes', header: 'Notes', accessor: 'notes', minWidth: '180px' },
  ]

  const total = payments.reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0)

  return (
    <>
      <header className="payment-out-header">
        <div className="payment-out-header__top">
          <div className="payment-out-header__text">
            <p className="payment-out-header__eyebrow"><span aria-hidden="true">#</span> Payment Out</p>
            <h1 className="payment-out-header__title">Payments to Vendors & Expenses</h1>
            <p className="payment-out-header__description">Record vendor payments or expenses. Each remote record updates the selected account balance.</p>
          </div>
          <div className="payment-out-header__actions">
            <Button size="sm" variant="secondary" onClick={onRefresh} disabled={loading}>Refresh</Button>
          </div>
        </div>
        <div className="payment-out-kpi-grid">
          <div className="payment-out-kpi-card">
            <span className="payment-out-kpi-card__label">Total Payments & Expenses</span>
            <span className="payment-out-kpi-card__value">{formatMoney(total)}</span>
          </div>
          <div className="payment-out-kpi-card">
            <span className="payment-out-kpi-card__label">Recorded</span>
            <span className="payment-out-kpi-card__value">{payments.length}</span>
          </div>
        </div>
      </header>

      <DataTable
        data={payments}
        columns={columns}
        getRowId={(payment) => payment.id}
        searchPlaceholder="Search payment or vendor..."
        minWidth={900}
        initialPageSize={10}
        loading={loading}
      />
    </>
  )
}

function PaymentOutForm({ toast, canRecordPayment, canRecordExpense, currentFirmId, accounts, purchases, onSaved }) {
  const localMode = !currentFirmId
  const [form, setForm] = useState({
    vendorId: '',
    sourceType: 'purchase',
    sourceId: '',
    expenseType: '',
    date: new Date().toISOString().slice(0, 10),
    amount: 0,
    mode: 'Cash',
    accountId: accounts[0]?.id ?? '',
    notes: '',
  })
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!form.accountId && accounts[0]?.id) {
      // Select the first account when a remote account list finishes loading.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm((current) => ({ ...current, accountId: accounts[0].id }))
    }
  }, [accounts, form.accountId])

  const openPurchases = useMemo(
    () => purchases.filter((purchase) => Number(purchase.due ?? 0) > 0 && purchase.status !== 'Paid' && purchase.status !== 'Cancelled'),
    [purchases],
  )
  const vendorNames = useMemo(
    () => [...new Set(openPurchases.map((purchase) => purchase.vendorName).filter(Boolean))],
    [openPurchases],
  )
  const selectedVendorPurchases = openPurchases.filter((purchase) => !form.vendorId || purchase.vendorName === form.vendorId)
  const localExpenses = localMode ? getExpenses().filter((expense) => expense.type === form.expenseType) : []
  const canSubmit = form.sourceType === 'expense' ? canRecordExpense : canRecordPayment

  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }))

  const validate = () => {
    const nextErrors = {}
    if (!form.vendorId) nextErrors.vendorId = 'Select a vendor or expense type'
    if (!form.sourceId) nextErrors.sourceId = 'Select a source'
    if (!form.amount || Number(form.amount) <= 0) nextErrors.amount = 'Enter an amount greater than 0'
    if (!form.accountId) nextErrors.accountId = 'Select an account'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!canSubmit || isSubmitting || !validate()) {
      if (canSubmit && !isSubmitting && Object.keys(errors).length === 0) toast.error('Please complete the required fields')
      return
    }

    const source = selectedVendorPurchases.find((entry) => entry.number === form.sourceId || entry.id === form.sourceId)
    if (form.sourceType === 'purchase' && !source) {
      toast.error('Select an outstanding purchase')
      return
    }
    if (form.sourceType === 'purchase' && Number(form.amount) > Number(source.due ?? 0)) {
      toast.error(`Amount exceeds outstanding ${formatMoney(source.due ?? 0)}`)
      return
    }

    setIsSubmitting(true)
    try {
      if (currentFirmId) {
        if (form.sourceType === 'expense') {
          await createExpenseRemote(currentFirmId, {
            type: form.expenseType,
            description: form.notes || `${form.expenseType} expense`,
            amount: Number(form.amount),
            mode: form.mode,
            accountId: form.accountId,
            expenseDate: `${form.date}T00:00:00.000Z`,
            notes: form.notes,
          })
        } else {
          await createPaymentOutRemote(currentFirmId, {
            purchaseId: source.id,
            vendorId: source.vendorId,
            amount: Number(form.amount),
            mode: form.mode,
            accountId: form.accountId,
            paymentDate: `${form.date}T00:00:00.000Z`,
            notes: form.notes,
          })
        }
      } else {
        const localSource = localExpenses.find((entry) => entry.id === form.sourceId)
        recordPaymentOutFinance({
          purchaseId: form.sourceType === 'purchase' ? (source?.number ?? form.sourceId) : null,
          expenseId: form.sourceType === 'expense' ? localSource?.id : null,
          vendorName: form.sourceType === 'expense' ? form.expenseType : source?.vendorName ?? form.vendorId,
          amount: Number(form.amount),
          mode: form.mode,
          accountId: form.accountId,
          date: form.date,
          notes: form.notes,
        })
      }
      toast.success(`Payment of ${formatMoney(Number(form.amount))} recorded.`)
      setForm((current) => ({ ...current, amount: 0, sourceId: '', notes: '' }))
      onSaved()
    } catch (cause) {
      toast.error(cause?.message ?? 'Could not record payment')
    } finally {
      setIsSubmitting(false)
    }
  }

  const sourceOptions = form.sourceType === 'purchase'
    ? [
        { value: '', label: 'Select purchase...' },
        ...selectedVendorPurchases.map((purchase) => ({
          value: purchase.id,
          label: `${purchase.number} — Due ${formatMoney(purchase.due ?? 0)}`,
        })),
      ]
    : localMode
      ? [
          { value: '', label: 'Select expense...' },
          ...localExpenses.map((expense) => ({ value: expense.id, label: `${expense.id} — ${expense.description} (${formatMoney(expense.amount)})` })),
        ]
      : [{ value: 'new-expense', label: `New ${form.expenseType || 'expense'} record` }]

  return (
    <Card className="payment-out-card">
      <CardBody>
        <h3 className="payment-out-title">Record Payment Out</h3>
        <form className="payment-out-form" onSubmit={handleSubmit} noValidate>
          <FormSection>
            <FormGrid>
              <FormField label="Vendor (or Expense Type)" error={errors.vendorId} required>
                <Select
                  value={form.vendorId}
                  onChange={(event) => {
                    const value = event.target.value
                    const isExpense = value.startsWith('expense:')
                    setForm((current) => ({
                      ...current,
                      vendorId: value,
                      sourceType: isExpense ? 'expense' : 'purchase',
                      expenseType: isExpense ? value.slice('expense:'.length) : '',
                      sourceId: isExpense && !localMode ? 'new-expense' : '',
                    }))
                  }}
                  options={[
                    { value: '', label: 'Select vendor or expense...' },
                    ...vendorNames.map((name) => ({ value: name, label: name })),
                    ...(canRecordExpense ? EXPENSE_TYPES.map((type) => ({ value: `expense:${type}`, label: `Expense · ${type}` })) : []),
                  ]}
                  placeholder="Select vendor"
                />
              </FormField>
              <FormField label="Source" error={errors.sourceId} required hint={form.sourceType === 'purchase' ? 'Outstanding purchases for the selected vendor' : 'The remote expense is created when you submit'}>
                <Select
                  value={form.sourceId}
                  onChange={(event) => setField('sourceId', event.target.value)}
                  options={sourceOptions}
                  placeholder="Select source"
                />
              </FormField>
              <FormField label="Payment Date">
                <FormInput type="date" value={form.date} onChange={(event) => setField('date', event.target.value)} />
              </FormField>
              <FormField label="Amount" error={errors.amount} required>
                <FormInput type="number" min="0" step="0.01" value={form.amount} onChange={(event) => setField('amount', event.target.value)} placeholder="0.00" />
              </FormField>
              <FormField label="Payment Mode" required>
                <Select value={form.mode} onChange={(event) => setField('mode', event.target.value)} options={MODES} />
              </FormField>
              <FormField label="Account" error={errors.accountId} required>
                <Select value={form.accountId} onChange={(event) => setField('accountId', event.target.value)} options={accounts.map((account) => ({ value: account.id, label: account.name }))} placeholder="Select account" />
              </FormField>
            </FormGrid>
            <FormField label="Notes" optional>
              <FormInput value={form.notes} onChange={(event) => setField('notes', event.target.value)} placeholder="NEFT reference or expense details..." />
            </FormField>
            <FormActions>
              <Button type="submit" variant="primary" disabled={isSubmitting || !canSubmit || accounts.length === 0}>Record Payment</Button>
            </FormActions>
          </FormSection>
        </form>
      </CardBody>
    </Card>
  )
}
