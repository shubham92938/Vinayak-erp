import { useEffect, useState } from 'react'
import { Badge, Card, CardBody } from '../../../components/ui'
import { useFirmContext } from '../../../context/hooks'
import { getAccounts, formatMoney } from '../../../core/store'
import { listAccountsRemote } from '../../transactions/services/transactionApiService'
import '../styles/balance.css'

const ACCOUNT_VARIANTS = {
  cash: 'neutral',
  bank: 'info',
  digital: 'info',
  Cash: 'neutral',
  Bank: 'info',
}

function accountBalance(account) {
  return Number(account.currentBalance ?? account.balance ?? 0)
}

export default function BalancePage() {
  const { currentFirmId } = useFirmContext()
  const [accounts, setAccounts] = useState(() => currentFirmId ? [] : getAccounts())
  const [loading, setLoading] = useState(Boolean(currentFirmId))
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    if (!currentFirmId) {
      // Preserve the local/demo compatibility path when no firm is selected.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAccounts(getAccounts())
      setError(null)
      setLoading(false)
      return () => { active = false }
    }

    setLoading(true)
    listAccountsRemote(currentFirmId)
      .then((rows) => {
        if (active) {
          setAccounts(rows.filter((account) => String(account.status ?? 'active').toLowerCase() !== 'inactive'))
          setError(null)
        }
      })
      .catch((cause) => {
        if (active) {
          setAccounts([])
          setError(cause)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [currentFirmId])

  const orderedAccounts = [...accounts].sort((a, b) => accountBalance(a) - accountBalance(b))
  const totalBalance = orderedAccounts.reduce((sum, account) => sum + accountBalance(account), 0)

  return (
    <div className="balance-page">
      <header className="balance-header">
        <div className="balance-header__top">
          <div className="balance-header__text">
            <p className="balance-header__eyebrow"><span aria-hidden="true">#</span> Balance</p>
            <h1 className="balance-header__title">Account Balances</h1>
            <p className="balance-header__description">
              Cash, bank accounts and other configured accounts with current balances.
            </p>
          </div>
        </div>
        <div className="balance-kpi-grid">
          <div className="balance-kpi-card">
            <span className="balance-kpi-card__label">Total Balance (All Accounts)</span>
            <span className="balance-kpi-card__value">{formatMoney(totalBalance)}</span>
          </div>
        </div>
      </header>

      {error && <p className="balance-load-error" role="alert">Could not load account balances: {error.message}</p>}
      {loading && <p className="balance-loading" role="status">Loading account balances…</p>}

      <Card className="balance-card">
        <CardBody>
          <h3 className="balance-card__title">Accounts</h3>
          <div className="balance-table-wrap">
            <table className="balance-table">
              <thead>
                <tr><th>Account Name</th><th>Type</th><th className="align-right">Opening Balance</th><th className="align-right">Total Debit</th><th className="align-right">Total Credit</th><th className="align-right">Current Balance</th></tr>
              </thead>
              <tbody>
                {orderedAccounts.map((account) => {
                  const balance = accountBalance(account)
                  return (
                    <tr key={account.id} className={balance < 0 ? 'balance-row--negative' : ''}>
                      <td>{account.name}</td>
                      <td>
                        <Badge variant={ACCOUNT_VARIANTS[account.type] ?? 'neutral'} size="sm">{account.type}</Badge>
                      </td>
                      <td className="align-right">{formatMoney(account.openingBalance)}</td>
                      <td className="align-right">—</td>
                      <td className="align-right">—</td>
                      <td className="align-right">{formatMoney(balance)}</td>
                    </tr>
                  )
                })}
                {!loading && orderedAccounts.length === 0 && (
                  <tr><td colSpan="6" className="balance-empty">No accounts found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>
    </div>
  )
}
