import { getSaleTotals } from '../services/saleService'

export default function InvoicePreview({ sale, totals: suppliedTotals }) {
  const totals = suppliedTotals ?? getSaleTotals(sale)
  const fmt = (value) => `₹${Number(value ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
  const paid = Number(sale?.paid ?? sale?.advance ?? 0)

  return (
    <div className="sales-preview" role="region" aria-label="Invoice preview">
      <div className="sales-preview__line"><strong>Product subtotal</strong><span>{fmt(totals.subtotal)}</span></div>
      <div className="sales-preview__line"><span>Tax</span><span>{fmt(totals.taxTotal)}</span></div>
      <div className="sales-preview__line"><span>Gross bill</span><span>{fmt(totals.grossTotal)}</span></div>
      <div className="sales-preview__line sales-preview__line--subsidy"><strong>Subsidy ({totals.subsidyRate}%)</strong><span>− {fmt(totals.subsidyAmount)}</span></div>
      <div className="sales-preview__line sales-preview__line--total"><strong>Customer payable</strong><span>{fmt(totals.total)}</span></div>
      <div className="sales-preview__line"><span>Advance received</span><span>{fmt(paid)}</span></div>
      <div className="sales-preview__line"><strong>Due</strong><span>{fmt(Math.max(0, totals.total - paid))}</span></div>
      <div className="sales-preview__line"><span>Product lines</span><span>{sale?.items?.length ?? 0}</span></div>
    </div>
  )
}
