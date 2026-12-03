import { useCallback } from 'react'
import { Card, CardBody } from '../../../components/ui'
import { errorMessage } from '../../../core/api/firmApi'
import { getProfitLossRemote } from '../../../core/api/financeApi'
import { financialYearRange } from '../../../core/dateRanges'
import useFirmQuery from '../../../hooks/useFirmQuery'
import '../styles/profitLoss.css'

export default function ProfitLossPage() {
  const range = financialYearRange()
  const { fromDate, toDate } = range
  const fetchProfitLoss = useCallback(
    (firmId) => getProfitLossRemote(firmId, { fromDate, toDate }),
    [fromDate, toDate],
  )
  const { data, loading, error } = useFirmQuery(fetchProfitLoss, [range.fromDate, range.toDate], { initialData: null })
  const money = (value) => `₹${Number(value ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
  const values = data ?? {}
  return <div className="profit-loss-page"><header className="profit-loss-header"><div className="profit-loss-header__text"><p className="profit-loss-header__eyebrow"><span aria-hidden="true">#</span> Profit &amp; Loss</p><h1 className="profit-loss-header__title">Profit &amp; Loss Statement</h1><p className="profit-loss-header__description">Server-computed figures for {range.label}.</p></div></header>{error && <p className="profit-loss-error" role="alert">Could not load profit and loss: {errorMessage(error)}</p>}{loading && <p className="profit-loss-loading" role="status">Loading profit and loss…</p>}<div className="profit-loss-kpi-grid"><KpiCard label="Revenue" value={data ? money(values.revenue) : '—'} /><KpiCard label="COGS" value={data ? money(values.cogs) : '—'} /><KpiCard label="Gross Profit" value={data ? money(values.grossProfit) : '—'} /><KpiCard label="Expenses" value={data ? money(values.expenses) : '—'} /><KpiCard label="Net Profit" value={data ? money(values.netProfit) : '—'} /></div><Card className="profit-loss-card"><CardBody><h3 className="profit-loss-title">Period</h3><p>{range.fromDate} → {range.toDate}</p>{data?.counts && <p>Sales: {data.counts.sales ?? 0} · Purchases: {data.counts.purchases ?? 0} · Expenses: {data.counts.expenses ?? 0}</p>}</CardBody></Card></div>
}
function KpiCard({ label, value }) { return <div className="profit-loss-kpi-card"><span className="profit-loss-kpi-card__label">{label}</span><span className="profit-loss-kpi-card__value">{value}</span></div> }
