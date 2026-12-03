import { useCallback } from 'react'
import { X } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../../components/ui'
import { errorMessage } from '../../../core/api/firmApi'
import { getSaleRemote } from '../services/saleApiService'
import { getSalesOrderRemote } from '../../sales-orders/services/salesOrderApiService'
import { formatMoney, formatRecordedDate } from '../components/saleUtils'
import { useFirmContext } from '../../../context/hooks'
import useFirmQuery from '../../../hooks/useFirmQuery'
import useFirmResource from '../../../hooks/useFirmResource'
import '../styles/sales.css'

function detailValue(value) { return value === null || value === undefined || value === '' ? '—' : value }

export default function SaleDetailsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { currentFirmId } = useFirmContext()
  const { saleId } = useParams()
  const fetchRecord = useCallback(async (firmId) => {
    try { return { ...(await getSaleRemote(firmId, saleId)), kind: 'sale' } } catch (saleError) {
      if (saleError.code !== 'NOT_FOUND') throw saleError
      return { ...(await getSalesOrderRemote(firmId, saleId)), kind: 'order' }
    }
  }, [saleId])
  const { data: record, loading, error } = useFirmQuery(fetchRecord, [saleId], { initialData: null })
  const { items: customers } = useFirmResource('customers')
  const { items: products } = useFirmResource('products')
  const customer = customers.find((entry) => entry.id === record?.customerId)
  const isSalesOrder = record?.kind === 'order'
  const routePrefix = location.pathname.startsWith('/firms/') && currentFirmId ? `/firms/${currentFirmId}/workspace` : ''
  const goBack = () => navigate(`${routePrefix}/${isSalesOrder ? 'orders' : 'sales'}`)
  if (loading) return <div className="sales-page"><p className="sales-loading">Loading record…</p></div>
  if (!record) return <div className="sales-page"><section className="recorded-invoice-details"><header className="recorded-invoice-details__header"><h1>Record not found</h1><button type="button" className="recorded-invoice-close" onClick={goBack} aria-label="Close details"><X size={16} /></button></header><p className="sales-empty">{errorMessage(error, 'The selected record is not available in the current firm.')}</p><Button variant="secondary" onClick={goBack}>Back</Button></section></div>
  const items = Array.isArray(record.items) ? record.items : []
  const total = record.total
  const paid = record.paid ?? record.advance
  const due = record.due
  const subtotal = record.subtotal
  const taxTotal = record.taxTotal
  const grossTotal = record.grossTotal ?? record.total
  const subsidyAmount = record.subsidyAmount ?? 0
  return <div className="sales-page"><section className="recorded-invoice-details" aria-labelledby="invoice-details-title"><header className="recorded-invoice-details__header"><h1 id="invoice-details-title">{isSalesOrder ? 'Sales Order Details' : 'Completed Sale Details'}</h1><button type="button" className="recorded-invoice-close" onClick={goBack} aria-label="Close sale details" title="Close"><X size={16} /></button></header><div className="recorded-invoice-details__body"><div className="recorded-invoice-meta"><ReadOnlyField label="Date" value={formatRecordedDate(record.date ?? record.orderDate)} /><ReadOnlyField label="Customer" value={record.customerSnapshot?.name ?? record.customerName ?? customer?.name} /><ReadOnlyField label="Phone" value={record.customerSnapshot?.phone ?? customer?.phone} /><ReadOnlyField label="Address" value={customer?.address} /><ReadOnlyField label="Farmer Type" value={record.farmerType ?? record.buyerType ?? customer?.customerType} /><ReadOnlyField label="Subsidy" value={record.subsidyRate === undefined ? '—' : `${record.subsidyRate}% · ${formatMoney(subsidyAmount)}`} /><ReadOnlyField label="Document Type" value={record.type ?? 'Order'} /><ReadOnlyField label="Status" value={record.status} /></div><div className="recorded-invoice-lines-wrap"><table className="recorded-invoice-lines"><thead><tr><th>No.</th><th>Product Image</th><th>Product Name</th><th>Product Code</th><th>Quantity</th><th>Price</th><th>Tax</th><th>Sub Total</th></tr></thead><tbody>{items.length === 0 ? <tr><td colSpan="8" className="recorded-invoice-empty">No product lines recorded for this record.</td></tr> : items.map((item, index) => { const product = products.find((entry) => entry.id === item.productId); return <tr key={`${item.productId ?? item.name}-${index}`}><td>{index + 1}</td><td><img className="recorded-invoice-product-image" src={item.imageUrl || item.image || product?.image || ''} alt="" /></td><td className="recorded-invoice-product-name">{item.name ?? product?.name ?? '—'}</td><td>{item.code ?? product?.code ?? '—'}</td><td>{item.quantity ?? item.qty ?? '—'}</td><td>{formatMoney(item.price)}</td><td>{item.taxPct === undefined ? '—' : `${item.taxPct}%`}</td><td>{formatMoney(item.lineTotal)}</td></tr> })}</tbody><tfoot><SummaryRow label="Product Subtotal" value={subtotal} /><SummaryRow label="Total Tax" value={taxTotal} /><SummaryRow label="Gross Bill" value={grossTotal} /><SummaryRow label={`Subsidy (${record.subsidyRate ?? 0}%)`} value={subsidyAmount} emphasis="subsidy" /><SummaryRow label="Customer Payable" value={total} emphasis="grand" /><SummaryRow label="Paid" value={paid} emphasis="paid" /><SummaryRow label="Due Amount" value={due} emphasis="due" /></tfoot></table></div><label className="recorded-invoice-notes"><span>Notes</span><textarea value={detailValue(record.notes)} readOnly rows="2" aria-label="Record notes" /></label></div></section></div>
}

function ReadOnlyField({ label, value }) { return <label className="recorded-invoice-field"><span>{label}</span><input value={detailValue(value)} readOnly aria-label={label} /></label> }
function SummaryRow({ label, value, emphasis = '' }) { return <tr className={emphasis ? `recorded-invoice-summary--${emphasis}` : ''}><td colSpan="7">{label}</td><td>{formatMoney(value)}</td></tr> }
