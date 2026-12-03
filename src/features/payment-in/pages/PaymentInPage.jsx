import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { Button, Card, CardBody, Select, useToast } from '../../../components/ui'
import { FormActions, FormField, FormGrid, FormInput, FormSection } from '../../../components/forms'
import { DataTable } from '../../../components/data-table'
import { getPaymentsIn, formatMoney, formatDate, recordPaymentInFinance } from '../../../core/financeStore'
import { getAccounts } from '../../../core/store'
import { listAccountsRemote } from '../../transactions/services/transactionApiService'
import { listPaymentsInRemote, createPaymentInRemote } from '../services/paymentApiService'
import useCustomers from '../../customers/hooks/useCustomers'
import useSales from '../../sales/hooks/useSales'
import '../styles/paymentIn.css'

const EMPTY_SALES_FILTERS = Object.freeze({})

const MODES = [
  { value: 'Cash', label: 'Cash' },
  { value: 'Bank Transfer', label: 'Bank Transfer' },
  { value: 'UPI / Digital Wallet', label: 'UPI / Digital Wallet' },
  { value: 'Cheque', label: 'Cheque' },
]

export default function PaymentInPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const routePrefix = location.pathname.startsWith('/firms/') && currentFirmId
    ? `/firms/${currentFirmId}/workspace`
    : ''
  const canRecordPayment = hasModulePermission(currentUser, 'Payment In', 'create')
  const { allCustomers: customers } = useCustomers()
  const { allSales: sales, refresh: refreshSales } = useSales(EMPTY_SALES_FILTERS)
  const [accounts, setAccounts] = useState(() => currentFirmId ? [] : getAccounts())
  const [payments, setPayments] = useState(() => currentFirmId ? [] : getPaymentsIn())
  const [loading, setLoading] = useState(Boolean(currentFirmId))
  const [error, setError] = useState(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    if (!currentFirmId) {
      // Synchronize the legacy store when the page is outside a firm workspace.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAccounts(getAccounts())
      setPayments(getPaymentsIn())
      setLoading(false)
      return () => { active = false }
    }

    setLoading(true)
    Promise.all([listAccountsRemote(currentFirmId), listPaymentsInRemote(currentFirmId)])
      .then(([accountRows, paymentRows]) => {
        if (!active) return
        setAccounts(accountRows.filter((account) => String(account.status ?? 'active').toLowerCase() !== 'inactive'))
        setPayments(paymentRows)
        setError(null)
      })
      .catch((cause) => {
        if (active) {
          setAccounts([])
          setPayments([])
          setError(cause)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [currentFirmId, version])

  const refresh = () => setVersion((value) => value + 1)

  return (
    <div className="payment-in-page">
      {error && <div className="payment-in-load-error" role="alert">Could not load payments: {error.message}</div>}
      {loading && <div className="payment-in-loading" role="status">Loading payments…</div>}
      <PaymentInList navigate={navigate} routePrefix={routePrefix} payments={payments} accounts={accounts} customers={customers} sales={sales} loading={loading} />
      <PaymentInForm
        toast={toast}
        canRecordPayment={canRecordPayment}
        customers={customers}
        sales={sales}
        accounts={accounts}
        currentFirmId={currentFirmId}
        onSaved={() => {
          refresh()
          refreshSales()
        }}
      />
    </div>
  )
}

function PaymentInList({ navigate, routePrefix, payments, accounts, customers, sales, loading }) {
  const accountLabels = Object.fromEntries(accounts.map((account) => [account.id, account.name]))
  const customerLabels = Object.fromEntries(customers.map((customer) => [customer.id, customer.name]))
  const saleLabels = Object.fromEntries(sales.map((sale) => [sale.id, sale]))
  const columns = [
    { id: 'date', header: 'Date', accessor: 'date', width: '110px', cell: (row) => <span className="payment-in-date">{formatDate(row.date ?? row.paymentDate)}</span> },
    { id: 'invoiceId', header: 'Invoice', accessor: (row) => saleLabels[row.invoiceId]?.number ?? row.invoiceId, width: '140px' },
    { id: 'customerId', header: 'Customer', accessor: (row) => customerLabels[row.customerId] ?? row.customerId, width: '140px' },
    { id: 'farmerType', header: 'Farmer Type', accessor: (row) => saleLabels[row.invoiceId]?.farmerType ?? '—', width: '125px' },
    { id: 'subsidy', header: 'Subsidy', accessor: (row) => saleLabels[row.invoiceId]?.subsidyAmount ?? 0, width: '115px', align: 'right', cell: (row) => { const sale = saleLabels[row.invoiceId]; return sale ? `${sale.subsidyRate ?? 0}% · ${formatMoney(sale.subsidyAmount ?? 0)}` : '—' } },
    { id: 'payable', header: 'Customer Payable', accessor: (row) => saleLabels[row.invoiceId]?.total ?? 0, width: '130px', align: 'right', cell: (row) => formatMoney(saleLabels[row.invoiceId]?.total ?? 0) },
    { id: 'amount', header: 'Amount', accessor: 'amount', width: '110px', align: 'right', cell: (row) => <span className="payment-in-money">{formatMoney(row.amount)}</span> },
    { id: 'mode', header: 'Mode', accessor: 'mode', width: '140px' },
    { id: 'accountId', header: 'Account', accessor: (row) => accountLabels[row.accountId] ?? row.accountId, width: '140px' },
    { id: 'notes', header: 'Notes', accessor: 'notes', minWidth: '180px' },
    { id: 'actions', header: 'Actions', width: '90px', sortable: false, cell: (row) => row.invoiceId ? <Button variant="ghost" onClick={() => navigate(`${routePrefix}/sales/${row.invoiceId}`)}>View Sale</Button> : null },
  ]

  const total = payments.reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0)

  return (
    <>
      <header className="payment-in-header">
        <div className="payment-in-header__top">
          <div className="payment-in-header__text">
            <p className="payment-in-header__eyebrow"><span aria-hidden="true">#</span> Payment In</p>
            <h1 className="payment-in-header__title">Payments Received</h1>
            <p className="payment-in-header__description">Record customer payments received. Subsidy is already reflected in the sale payable and due amount.</p>
          </div>
          <div className="payment-in-header__actions">
            <Button size="sm" variant="secondary" onClick={() => navigate(`${routePrefix}/balance`)}>Account Balances</Button>
          </div>
        </div>
        <div className="payment-in-kpi-grid">
          <div className="payment-in-kpi-card"><span className="payment-in-kpi-card__label">Total Payments</span><span className="payment-in-kpi-card__value">{formatMoney(total)}</span></div>
          <div className="payment-in-kpi-card"><span className="payment-in-kpi-card__label">Payment Records</span><span className="payment-in-kpi-card__value">{payments.length}</span></div>
        </div>
      </header>

      <DataTable data={payments} columns={columns} getRowId={(payment) => payment.id} searchPlaceholder="Search payment or invoice..." minWidth={900} initialPageSize={10} loading={loading} />
    </>
  )
}

function PaymentInForm({ toast, canRecordPayment, customers, sales, accounts, currentFirmId, onSaved }) {
  const [form, setForm] = useState({ customerId: '', invoiceId: '', date: new Date().toISOString().slice(0, 10), amount: 0, mode: 'Cash', accountId: accounts[0]?.id ?? '', notes: '' })
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!form.accountId && accounts[0]?.id) {
      // Select the first account only after the account list arrives.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm((current) => ({ ...current, accountId: accounts[0].id }))
    }
  }, [accounts, form.accountId])

  const unpaidSales = sales.filter((sale) => Number(sale.due) > 0 && sale.status !== 'Cancelled')

  const validate = () => {
    const nextErrors = {}
    if (!form.customerId) nextErrors.customerId = 'Select a customer'
    if (!form.invoiceId) nextErrors.invoiceId = 'Select a sale'
    if (!form.amount || Number(form.amount) <= 0) nextErrors.amount = 'Enter an amount greater than 0'
    if (!form.accountId) nextErrors.accountId = 'Select an account'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!canRecordPayment || isSubmitting) return
    if (!validate()) {
      toast.error('Please complete the required fields')
      return
    }

    const sale = sales.find((entry) => entry.id === form.invoiceId)
    if (sale && Number(form.amount) > Number(sale.due ?? 0)) {
      toast.error(`Amount exceeds outstanding ${formatMoney(sale.due ?? 0)}`)
      return
    }

    setIsSubmitting(true)
    try {
      if (currentFirmId) {
        await createPaymentInRemote(currentFirmId, {
          customerId: form.customerId,
          invoiceId: form.invoiceId,
          amount: Number(form.amount),
          mode: form.mode,
          accountId: form.accountId,
          paymentDate: `${form.date}T00:00:00.000Z`,
          notes: form.notes,
        })
      } else {
        recordPaymentInFinance({
          customerId: form.customerId,
          invoiceId: form.invoiceId,
          amount: Number(form.amount),
          mode: form.mode,
          accountId: form.accountId,
          notes: form.notes,
          date: form.date,
        })
      }
      toast.success('Payment recorded. Customer balance and due amount updated.')
      setForm((current) => ({ ...current, amount: 0, invoiceId: '', notes: '' }))
      onSaved?.()
    } catch (error) {
      toast.error(error?.message ?? 'Could not record payment')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="payment-in-card">
      <CardBody>
        <h3 className="payment-in-title">Record Payment In</h3>
        <form className="payment-in-form" onSubmit={handleSubmit} noValidate>
          <FormSection>
            <FormGrid>
              <FormField label="Customer" error={errors.customerId} required>
                <Select value={form.customerId} onChange={(event) => setForm((current) => ({ ...current, customerId: event.target.value, invoiceId: '' }))} options={customers.map((customer) => ({ value: customer.id, label: customer.name }))} placeholder="Select customer" />
              </FormField>
              <FormField label="Sale reference" error={errors.invoiceId} required hint="Only outstanding customer sales are listed.">
                <Select value={form.invoiceId} onChange={(event) => setForm((current) => ({ ...current, invoiceId: event.target.value }))} options={unpaidSales.filter((sale) => sale.customerId === form.customerId).map((sale) => ({ value: sale.id, label: `${sale.number} — Payable ${formatMoney(sale.total)} · Due ${formatMoney(sale.due)}` }))} placeholder="Select sale" />
              </FormField>
              <FormField label="Payment date"><FormInput type="date" value={form.date} onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))} /></FormField>
              <FormField label="Amount" error={errors.amount} required><FormInput type="number" min="0" step="0.01" value={form.amount} onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))} placeholder="0.00" /></FormField>
              <FormField label="Payment mode" required><Select value={form.mode} onChange={(event) => setForm((current) => ({ ...current, mode: event.target.value }))} options={MODES} /></FormField>
              <FormField label="Account" error={errors.accountId} required><Select value={form.accountId} onChange={(event) => setForm((current) => ({ ...current, accountId: event.target.value }))} options={accounts.map((account) => ({ value: account.id, label: account.name }))} placeholder="Select account" /></FormField>
            </FormGrid>
            <FormField label="Notes" optional><FormInput value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} placeholder="Cash deposit, NEFT reference..." /></FormField>
            <FormActions><Button type="submit" variant="primary" disabled={isSubmitting || !canRecordPayment}>Record Payment</Button></FormActions>
          </FormSection>
        </form>
      </CardBody>
    </Card>
  )
}
