/* eslint-disable react-refresh/only-export-components */
import { Eye, FileDown } from 'lucide-react'
import { RecordedTable } from '../../../components/recorded'
import { formatMoney, formatDate } from './salesOrderUtils'
import { normalizeFarmerType } from '../../../core/farmerSubsidy'

export const SALES_ORDER_CSV_COLUMNS = [
  { key: 'number', label: 'Order Number' },
  { key: 'customerName', label: 'Buyer' },
  { key: 'farmerType', label: 'Farmer Type' },
  { key: 'orderDate', label: 'Date' },
  { key: 'subtotal', label: 'Product Subtotal' },
  { key: 'taxTotal', label: 'Tax' },
  { key: 'subsidyRate', label: 'Subsidy Rate' },
  { key: 'subsidyAmount', label: 'Subsidy Amount' },
  { key: 'grossTotal', label: 'Gross Bill Amount' },
  { key: 'total', label: 'Customer Payable' },
  { key: 'advance', label: 'Advance Paid Amount' },
  { key: 'due', label: 'Due Amount' },
  { key: 'paymentMode', label: 'Payment Mode' },
  { key: 'status', label: 'Status' },
]

export function salesOrderCsvRows(orders) {
  return orders.map((order) => ({
    number: order.number,
    customerName: order.customerName,
    farmerType: normalizeFarmerType(order.farmerType ?? order.buyerType),
    orderDate: order.orderDate,
    subtotal: order.subtotal ?? 0,
    taxTotal: order.taxTotal ?? 0,
    subsidyRate: `${order.subsidyRate ?? 0}%`,
    subsidyAmount: order.subsidyAmount ?? 0,
    grossTotal: order.grossTotal ?? ((order.subtotal ?? 0) + (order.taxTotal ?? 0)),
    total: order.total,
    advance: order.advance ?? 0,
    due: order.due ?? Math.max(0, (order.total ?? 0) - (order.advance ?? 0)),
    paymentMode: order.paymentMode ?? 'Online',
    status: order.status,
  }))
}

export default function SalesOrderTable({ orders, filters, onFiltersChange, onRowView, onDownloadCsv, canExport = true }) {
  const columns = [
    { key: 'number', label: 'S.NO. ↕', width: '82px', render: (order) => order.number },
    { key: 'customerName', label: 'BUYER ↕', minWidth: '160px' },
    { key: 'farmerType', label: 'FARMER TYPE ↕', width: '130px', render: (order) => normalizeFarmerType(order.farmerType ?? order.buyerType) },
    { key: 'orderDate', label: 'DATE ↕', width: '84px', render: (order) => formatDate(order.orderDate) },
    { key: 'subtotal', label: 'PRODUCT SUBTOTAL ↕', width: '135px', align: 'right', render: (order) => formatMoney(order.subtotal ?? 0) },
    { key: 'taxTotal', label: 'TAX ↕', width: '105px', align: 'right', render: (order) => formatMoney(order.taxTotal ?? 0) },
    { key: 'subsidy', label: 'SUBSIDY ↕', width: '110px', align: 'right', render: (order) => `${order.subsidyRate ?? 0}% · ${formatMoney(order.subsidyAmount ?? 0)}` },
    { key: 'grossTotal', label: 'GROSS BILL AMOUNT ↕', width: '135px', align: 'right', render: (order) => formatMoney(order.grossTotal ?? ((order.subtotal ?? 0) + (order.taxTotal ?? 0))) },
    { key: 'total', label: 'CUSTOMER PAYABLE ↕', width: '135px', align: 'right', render: (order) => formatMoney(order.total) },
    { key: 'advance', label: 'ADVANCE PAID AMOUNT ↕', width: '128px', align: 'right', render: (order) => formatMoney(order.advance ?? 0) },
    { key: 'due', label: 'DUE AMOUNT ↕', width: '105px', align: 'right', render: (order) => formatMoney(order.due ?? Math.max(0, (order.total ?? 0) - (order.advance ?? 0))) },
    { key: 'paymentMode', label: 'PAYMENT MODE ↕', width: '105px', render: (order) => order.paymentMode ?? 'Online' },
    { key: 'saleType', label: 'SALE TYPE ↕', width: '95px', render: (order) => order.saleType ?? 'Retail' },
    { key: 'status', label: 'STATUS ↕', width: '95px', render: (order) => <span className={`recorded-status recorded-status--${String(order.status).toLowerCase().replaceAll(' ', '-')}`}>{order.status}</span> },
    { key: 'actions', label: 'ACTION', width: '70px', align: 'center', render: (order) => <button type="button" className="recorded-row-actions__button" onClick={() => onRowView(order.id)} aria-label={`View ${order.number}`} title="View"><Eye size={13} /></button> },
  ]

  return (
    <RecordedTable
      rows={orders}
      columns={columns}
      getRowId={(order) => order.id}
      initialPageSize={10}
      pageSizeOptions={[5, 10, 15, 25]}
      search={filters.search}
      onSearchChange={(search) => onFiltersChange((current) => ({ ...current, search }))}
      searchPlaceholder="Search Buyer"
      searchLabel="Search buyer"
      searchTitle="Search Buyer"
      filters={(
        <>
          <label><span>Payment Mode</span><select value={filters.paymentMode} onChange={(event) => onFiltersChange((current) => ({ ...current, paymentMode: event.target.value }))}><option value="all">-- All Payment Modes --</option><option>Cash</option><option>Bank Transfer</option><option>UPI / Digital Wallet</option><option>Cheque</option><option>Online</option></select></label>
          <label><span>Sale Type</span><select value={filters.saleType} onChange={(event) => onFiltersChange((current) => ({ ...current, saleType: event.target.value }))}><option value="all">-- All Sale Types --</option><option>Retail</option><option>Wholesale</option><option>Dealer</option></select></label>
          <label><span>Farmer Type</span><select value={filters.buyerType} onChange={(event) => onFiltersChange((current) => ({ ...current, buyerType: event.target.value }))}><option value="all">-- All Farmer Types --</option><option>Big Farmer</option><option>Small Farmer</option></select></label>
          <label><span>From Date:</span><input type="date" value={filters.fromDate} onChange={(event) => onFiltersChange((current) => ({ ...current, fromDate: event.target.value }))} aria-label="Sales orders from date" /></label>
          <label><span>To Date:</span><input type="date" value={filters.toDate} onChange={(event) => onFiltersChange((current) => ({ ...current, toDate: event.target.value }))} aria-label="Sales orders to date" /></label>
        </>
      )}
      filterRow={(order) => {
        const farmerType = normalizeFarmerType(order.farmerType ?? order.buyerType ?? order.customerSnapshot?.customerType)
        const date = String(order.orderDate).slice(0, 10)
        return (filters.paymentMode === 'all' || (order.paymentMode ?? 'Online') === filters.paymentMode) &&
          (filters.saleType === 'all' || (order.saleType ?? 'Retail') === filters.saleType) &&
          (filters.buyerType === 'all' || farmerType === filters.buyerType) &&
          (!filters.fromDate || date >= filters.fromDate) && (!filters.toDate || date <= filters.toDate)
      }}
      actions={canExport ? <button type="button" className="recorded-table__export" onClick={onDownloadCsv}><FileDown size={13} /> Export</button> : null}
      emptyMessage="No sales orders found."
      ariaLabel="Sales orders"
      minWidth={1750}
    />
  )
}
