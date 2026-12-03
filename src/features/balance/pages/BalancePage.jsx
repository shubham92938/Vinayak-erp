import { useCallback } from 'react'
import { Badge, Card, CardBody } from '../../../components/ui'
import { errorMessage } from '../../../core/api/firmApi'
import useFirmQuery from '../../../hooks/useFirmQuery'
import { getBalanceRemote } from '../../../core/api/financeApi'
import '../styles/balance.css'

const ACCOUNT_VARIANTS = { cash: 'neutral', bank: 'info', digital: 'info', Cash: 'neutral', Bank: 'info' }

export default function BalancePage() {
  const fetchBalance = useCallback((firmId) => getBalanceRemote(firmId), [])
  const { data = { accounts: [], totalBalance: 0 }, loading, error, refresh } = useFirmQuery(fetchBalance, [], { initialData: { accounts: [], totalBalance: 0 } })
  const accounts = [...(data.accounts ?? [])].sort((a, b) => Number(a.currentBalance ?? a.balance ?? 0) - Number(b.currentBalance ?? b.balance ?? 0))
  const totalBalance = Number(data.totalBalance ?? accounts.reduce((sum, account) => sum + Number(account.currentBalance ?? account.balance ?? 0), 0))
  const money = (value) => `₹${Number(value ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
  return <div className="balance-page"><header className="balance-header"><div className="balance-header__top"><div className="balance-header__text"><p className="balance-header__eyebrow"><span aria-hidden="true">#</span> Balance</p><h1 className="balance-header__title">Account Balances</h1><p className="balance-header__description">Current account balances for the selected firm.</p></div><button type="button" className="recorded-secondary-button" onClick={refresh} disabled={loading}>Refresh</button></div><div className="balance-kpi-grid"><div className="balance-kpi-card"><span className="balance-kpi-card__label">Total Balance (All Accounts)</span><span className="balance-kpi-card__value">{money(totalBalance)}</span></div></div></header>{error && <p className="balance-load-error" role="alert">{errorMessage(error, 'Could not load account balances')}</p>}{loading && <p className="balance-loading" role="status">Loading account balances…</p>}<Card className="balance-card"><CardBody><h3 className="balance-card__title">Accounts</h3><div className="balance-table-wrap"><table className="balance-table"><thead><tr><th>Account Name</th><th>Type</th><th className="align-right">Opening Balance</th><th className="align-right">Current Balance</th></tr></thead><tbody>{accounts.map((account) => <tr key={account.id} className={Number(account.currentBalance ?? account.balance ?? 0) < 0 ? 'balance-row--negative' : ''}><td>{account.name}</td><td><Badge variant={ACCOUNT_VARIANTS[account.type] ?? 'neutral'} size="sm">{account.type}</Badge></td><td className="align-right">{money(account.openingBalance)}</td><td className="align-right">{money(account.currentBalance ?? account.balance)}</td></tr>)}{!loading && accounts.length === 0 && <tr><td colSpan="4" className="balance-empty">No accounts found.</td></tr>}</tbody></table></div></CardBody></Card></div>
}
