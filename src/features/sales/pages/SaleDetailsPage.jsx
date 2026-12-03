import { X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { getCustomerById } from '../../../core/store'
import { getSaleById } from '../../../core/salesStore'
import { getSalesOrderById } from '../../sales-orders/services/salesOrderService'
import { getSaleRemote } from '../services/saleApiService'
import { getCustomer } from '../../customers/services/customerApiService'
import { getSaleTotals } from '../services/saleService'
import { formatMoney, formatRecordedDate } from '../components/saleUtils'
import { getProducts } from '../../products/services/productService'
import { productImageUrl } from '../../products/utils/productUtils'
import { useFirmContext } from '../../../context/hooks'
import '../styles/sales.css'

function detailValue(value) {
  return value === null || value === undefined || value === '' ? '—' : value
}

export default function SaleDetailsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { currentFirmId } = useFirmContext()
  const { saleId } = useParams()
  const [sale, setSale] = useState(() => currentFirmId ? null : getSaleById(saleId))
  const [remoteCustomer, setRemoteCustomer] = useState(null)
  const [loading, setLoading] = useState(Boolean(currentFirmId))
  const [error, setError] = useState(null)
  const localSalesOrder = getSalesOrderById(saleId)
  const salesOrder = sale ? null : localSalesOrder
  const record = useMemo(() => sale ?? (salesOrder ? {
    ...salesOrder,
    date: salesOrder.orderDate,
    paid: salesOrder.advance ?? 0,
    due: Math.max(0, (salesOrder.total ?? 0) - (salesOrder.advance ?? 0)),
    detailStatus: salesOrder.status,
  } : null), [sale, salesOrder])
  const isSalesOrder = Boolean(!sale && salesOrder)
  const customer = remoteCustomer ?? (record?.customerId ? getCustomerById(record.customerId) : null)

  useEffect(() => {
    let active = true
    if (!currentFirmId) {
      // Keep the legacy/demo route synchronous when no firm workspace is selected.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSale(getSaleById(saleId))
      setRemoteCustomer(null)
      setLoading(false)
      return () => { active = false }
    }

    setLoading(true)
    getSaleRemote(currentFirmId, saleId)
      .then((remoteSale) => {
        if (active) {
          setSale(remoteSale)
          setRemoteCustomer(null)
          setError(null)
          if (remoteSale.customerId) {
            getCustomer(currentFirmId, remoteSale.customerId)
              .then((customerRecord) => {
                if (active) setRemoteCustomer(customerRecord)
              })
              .catch(() => {
                // The sale snapshot still provides a useful name/phone.
              })
          }
        }
      })
      .catch((cause) => {
        if (active) {
          setSale(null)
          setError(cause)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [currentFirmId, saleId])

  useEffect(() => {
    if (!record || searchParams.get('print') !== '1') return undefined
    const timer = window.setTimeout(() => window.print(), 0)
    return () => window.clearTimeout(timer)
  }, [record, searchParams])

  const routePrefix = location.pathname.startsWith('/firms/') && currentFirmId
    ? `/firms/${currentFirmId}/workspace`
    : ''
  const goBack = () => navigate(`${routePrefix}/${isSalesOrder ? 'orders' : 'sales'}`)

  if (loading) return <div className="sales-page"><p className="sales-loading">Loading sale…</p></div>

  if (!record) {
    return (
      <div className="sales-page">
        <section className="recorded-invoice-details">
          <header className="recorded-invoice-details__header">
            <h1>Sale not found</h1>
            <button type="button" className="recorded-invoice-close" onClick={goBack} aria-label="Close sale details"><X size={16} /></button>
          </header>
          <p className="sales-empty">{error?.message ?? 'The selected sale is not available in the current firm.'}</p>
        </section>
      </div>
    )
  }

  const products = getProducts()
  const totals = getSaleTotals(record)
  const paid = Number(record.paid ?? record.advance ?? 0)
  const due = Number(record.due ?? Math.max(0, totals.total - paid))
  const items = Array.isArray(record.items) ? record.items : []

  return (
    <div className="sales-page">
      <section className="recorded-invoice-details" aria-labelledby="invoice-details-title">
        <header className="recorded-invoice-details__header">
          <h1 id="invoice-details-title">{isSalesOrder ? 'Sales Order Details' : 'Completed Sale Details'}</h1>
          <button type="button" className="recorded-invoice-close" onClick={goBack} aria-label="Close sale details" title="Close"><X size={16} /></button>
        </header>

        <div className="recorded-invoice-details__body">
          <div className="recorded-invoice-meta">
            <ReadOnlyField label="Sale Date" value={formatRecordedDate(record.date)} />
            <ReadOnlyField label="Customer" value={record.customerName ?? record.customerSnapshot?.name} />
            <ReadOnlyField label="Phone" value={record.customerSnapshot?.phone ?? customer?.phone} />
            <ReadOnlyField label="Address" value={customer?.address} />
            <ReadOnlyField label="Farmer Type" value={record.farmerType ?? record.buyerType ?? customer?.customerType} />
            <ReadOnlyField label="Subsidy" value={`${totals.subsidyRate}% · ${formatMoney(totals.subsidyAmount)}`} />
            <ReadOnlyField label="Document Type" value={record.type ?? record.orderType} />
            <ReadOnlyField label="Status" value={record.detailStatus ?? (record.status === 'APPROVED' ? 'Completed' : record.status)} />
          </div>

          <div className="recorded-invoice-lines-wrap">
            <table className="recorded-invoice-lines">
              <thead>
                <tr><th>No.</th><th>Product Image</th><th>Product Name</th><th>Product Code</th><th>Quantity</th><th>Price</th><th>Tax</th><th>Sub Total</th></tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr><td colSpan="8" className="recorded-invoice-empty">No product lines recorded for this sale.</td></tr>
                ) : items.map((item, index) => {
                  const product = products.find((entry) => entry.id === item.productId)
                  const taxPct = Number(item.taxPct ?? 0)
                  const lineSubtotal = Number(item.qty ?? item.quantity ?? 0) * Number(item.price ?? 0)
                  const lineTax = lineSubtotal * taxPct / 100
                  return (
                    <tr key={`${item.productId ?? item.name}-${index}`}>
                      <td>{index + 1}</td>
                      <td><img className="recorded-invoice-product-image" src={item.image || item.imageUrl || product?.image || productImageUrl()} alt="" /></td>
                      <td className="recorded-invoice-product-name">{item.name ?? product?.name ?? '—'}</td>
                      <td>{item.code ?? product?.code ?? '—'}</td>
                      <td>{item.qty ?? item.quantity ?? 0}</td>
                      <td>{formatMoney(item.price ?? 0)}</td>
                      <td>{taxPct}% ({formatMoney(lineTax)})</td>
                      <td>{formatMoney(lineSubtotal)}</td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <SummaryRow label="Product Subtotal" value={totals.subtotal} />
                <SummaryRow label="Total Tax" value={totals.taxTotal} />
                <SummaryRow label="Gross Bill" value={totals.grossTotal} />
                <SummaryRow label={`Subsidy (${totals.subsidyRate}%)`} value={totals.subsidyAmount} emphasis="subsidy" />
                <SummaryRow label="Customer Payable" value={totals.total} emphasis="grand" />
                <SummaryRow label="Paid" value={paid} emphasis="paid" />
                <SummaryRow label="Due Amount" value={due} emphasis="due" />
              </tfoot>
            </table>
          </div>

          <label className="recorded-invoice-notes">
            <span>Notes</span>
            <textarea value={detailValue(record.notes)} readOnly rows="2" aria-label="Sale notes" />
          </label>
        </div>
      </section>
    </div>
  )
}

function ReadOnlyField({ label, value }) {
  return (
    <label className="recorded-invoice-field">
      <span>{label}</span>
      <input value={detailValue(value)} readOnly aria-label={label} />
    </label>
  )
}

function SummaryRow({ label, value, emphasis = '' }) {
  return <tr className={emphasis ? `recorded-invoice-summary--${emphasis}` : ''}><td colSpan="7">{label}</td><td>{formatMoney(value)}</td></tr>
}
