/* eslint-disable react-refresh/only-export-components */
import { useState } from 'react'
import { Button, Select, Badge } from '../../../components/ui'
import { useAuth } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { DataTable } from '../../../components/data-table'
import { downloadCsv } from '../../../utils/csv'
import { formatMoney, formatDate } from '../../../core/store'
import { DateRangeFilter } from '../../../components/filters'
import useTransactions from '../hooks/useTransactions'
import '../styles/transactions.css'

const COLUMNS = [
  { key: 'date', label: 'Date' },
  { key: 'id', label: 'Transaction ID' },
  { key: 'type', label: 'Type' },
  { key: 'accountId', label: 'Account' },
  { key: 'description', label: 'Description' },
  { key: 'debit', label: 'Debit' },
  { key: 'credit', label: 'Credit' },
  { key: 'balance', label: 'Balance' },
  { key: 'customerId', label: 'Customer' },
  { key: 'productId', label: 'Product' },
]

const TYPE_FILTERS = [
  { value: 'all', label: 'All types' },
  { value: 'sale', label: 'Sales' },
  { value: 'purchase', label: 'Purchases' },
  { value: 'expense', label: 'Expenses' },
  { value: 'transfer', label: 'Transfers' },
  { value: 'payment-in', label: 'Payment In' },
  { value: 'payment-out', label: 'Payment Out' },
  { value: 'subsidy', label: 'Subsidy Applied' },
]

export default function TransactionsPage() {
  const { currentUser } = useAuth()
  const [filters, setFilters] = useState({ search: '', type: 'all', fromDate: '', toDate: '' })
  const { transactions, accounts, loading, error, refresh } = useTransactions(filters)
  const accountLabels = Object.fromEntries(accounts.map((account) => [account.id, account.name]))
  const canExportTransactions = hasModulePermission(currentUser, 'Transactions', 'export')

  const updateFilters = (patch) => setFilters((current) => ({ ...current, ...(typeof patch === 'function' ? patch(current) : patch) }))
  const totalCredit = transactions.reduce((sum, txn) => sum + (txn.amount > 0 && txn.type !== 'subsidy' ? txn.amount : 0), 0)
  const totalDebit = transactions.reduce((sum, txn) => sum + (txn.amount < 0 && txn.type !== 'subsidy' ? -txn.amount : 0), 0)
  const totalSubsidy = transactions.reduce((sum, txn) => sum + (txn.type === 'subsidy' ? Math.abs(txn.amount) : 0), 0)

  const exportCsv = () => {
    downloadCsv({
      filename: 'vinayak-transactions.csv',
      columns: COLUMNS,
      rows: transactions.map((txn) => ({
        date: txn.date,
        id: txn.transactionNumber ?? txn.id,
        type: txn.type === 'subsidy' ? 'Subsidy Applied' : txn.type,
        accountId: accountLabels[txn.accountId] ?? txn.accountId,
        description: txn.description,
        debit: txn.amount < 0 ? Math.abs(txn.amount) : 0,
        credit: txn.amount > 0 ? txn.amount : 0,
        balance: txn.balance,
        customerId: txn.customerId,
        productId: txn.productId,
      })),
    })
  }

  return (
    <div className="transactions-page">
      <header className="transactions-header">
        <div className="transactions-header__top">
          <div className="transactions-header__text">
            <p className="transactions-header__eyebrow"><span aria-hidden="true">#</span> Transactions</p>
            <h1 className="transactions-header__title">Transactions</h1>
            <p className="transactions-header__description">Account movement history with customer payments and farmer subsidy adjustments.</p>
          </div>
          <div className="transactions-header__actions">
            <Button variant="secondary" onClick={exportCsv} disabled={!canExportTransactions || loading}>Export CSV</Button>
            <Button variant="ghost" onClick={refresh} disabled={loading}>Refresh</Button>
          </div>
        </div>
        {error && <div className="transactions-load-error" role="alert">Could not load transactions: {error.message}</div>}
        {loading && <div className="transactions-loading" role="status">Loading transactions…</div>}
        <div className="transactions-kpi-grid">
          <KpiCard label="Total Credit" value={formatMoney(totalCredit)} />
          <KpiCard label="Total Debit" value={formatMoney(totalDebit)} />
          <KpiCard label="Subsidy Applied" value={formatMoney(totalSubsidy)} />
          <KpiCard label="Transactions" value={transactions.length} />
        </div>
      </header>

      <DataTable
        data={transactions}
        columns={buildColumns(accountLabels)}
        getRowId={(txn) => txn.id}
        search={filters.search}
        onSearchChange={(search) => updateFilters({ search })}
        searchPlaceholder="Search transaction ID or description..."
        minWidth={880}
        selectable
        filtersActive={Boolean(filters.search || filters.type !== 'all' || filters.fromDate || filters.toDate)}
        filters={(
          <div className="transactions-filters">
            <Select label="Type" options={TYPE_FILTERS} value={filters.type} onChange={(event) => updateFilters({ type: event.target.value })} />
            <DateRangeFilter
              label="Date Range"
              value={{ preset: filters.fromDate || filters.toDate ? 'custom' : 'all', start: filters.fromDate, end: filters.toDate }}
              onChange={({ start, end }) => updateFilters({ fromDate: start ?? '', toDate: end ?? '' })}
            />
          </div>
        )}
        onClearFilters={() => setFilters({ search: '', type: 'all', fromDate: '', toDate: '' })}
      />
    </div>
  )
}

function buildColumns(accountLabels) {
  return [
    { id: 'date', header: 'Date', accessor: 'date', width: '110px', cell: (row) => <span className="transactions-date">{formatDate(row.date)}</span> },
    { id: 'id', header: 'Transaction ID', accessor: (row) => row.transactionNumber ?? row.id, width: '130px' },
    { id: 'type', header: 'Type', accessor: 'type', width: '135px', cell: (row) => <BadgeBadge row={row} /> },
    { id: 'accountId', header: 'Account', accessor: (row) => accountLabels[row.accountId] ?? row.accountId ?? '—', width: '180px' },
    { id: 'description', header: 'Description', accessor: 'description', minWidth: '240px' },
    { id: 'amount', header: 'Amount', accessor: 'amount', width: '120px', align: 'right', cell: (row) => <span className={`transactions-money ${row.type === 'expense' || row.type === 'subsidy' ? 'danger' : 'success'}`}>{formatMoney(row.amount)}</span> },
    { id: 'balance', header: 'Balance', accessor: 'balance', width: '120px', align: 'right', cell: (row) => <span className="transactions-money">{formatMoney(row.balance)}</span> },
    { id: 'customerId', header: 'Customer', accessor: 'customerId', width: '110px' },
    { id: 'productId', header: 'Product', accessor: 'productId', width: '90px' },
  ]
}

function BadgeBadge({ row }) {
  const variant = row.type === 'sale' ? 'success' : row.type === 'subsidy' ? 'info' : row.type === 'purchase' ? 'info' : row.type === 'expense' ? 'danger' : row.type === 'transfer' ? 'info' : 'neutral'
  const label = row.type === 'subsidy' ? 'Subsidy Applied' : row.type
  return <Badge variant={variant} size="sm">{label}</Badge>
}

function KpiCard({ label, value }) {
  return (
    <div className="transactions-kpi-card">
      <span className="transactions-kpi-card__label">{label}</span>
      <span className="transactions-kpi-card__value">{value}</span>
    </div>
  )
}

export function formatMoneyT(amount) {
  return formatMoney(amount)
}
