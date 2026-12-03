import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useToast } from '../../../components/ui'
import { hasModulePermission } from '../../../core/accessControl'
import { getAccounts } from '../../../core/store'
import { createSale } from '../../../core/salesStore'
import { createSalesOrder } from '../../../core/salesOrdersStore'
import { createSalesOrderRemote } from '../../sales-orders/services/salesOrderApiService'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { calculateSubsidy, getFarmerSubsidyRate, normalizeFarmerType } from '../../../core/farmerSubsidy'
import { createSaleRemote } from '../services/saleApiService'
import { listAccountsRemote } from '../../transactions/services/transactionApiService'
import useCustomers from '../../customers/hooks/useCustomers'
import CustomerForm from '../../customers/components/CustomerForm'
import useSalesCatalogue from '../hooks/useSalesCatalogue'
import { productImageUrl } from '../../products/utils/productUtils'
import { formatMoney } from './saleUtils'
import './recordedOrderForm.css'

function today() {
  return new Date().toISOString().slice(0, 10)
}

const EMPTY_ITEM = { productId: '', name: '', qty: 1, price: 0, taxPct: 18, unit: 'nos' }

export default function RecordedSalesOrderForm({ mode = 'order', onClose }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const toast = useToast()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const effectiveMode = searchParams.get('source') === 'orders' ? 'order' : mode
  const { allCustomers: customers, refresh: refreshCustomers, loading: customersLoading } = useCustomers()
  const { products: catalogueProducts, categories, loading: catalogueLoading, error: catalogueError } = useSalesCatalogue()
  const [accounts, setAccounts] = useState(() => currentFirmId ? [] : getAccounts())
  const [accountsLoading, setAccountsLoading] = useState(Boolean(currentFirmId))
  const [accountsError, setAccountsError] = useState(null)
  const [showCustomerForm, setShowCustomerForm] = useState(false)
  const products = [...catalogueProducts].reverse()
  const categoriesById = useMemo(() => Object.fromEntries(categories.map((category) => [category.id, category])), [categories])
  const [form, setForm] = useState({
    date: today(),
    customerId: '',
    orderType: 'Invoice',
    reference: '',
    advance: '0',
    paymentType: 'Cash',
    advanceAccountId: '',
    notes: '',
    subsidyAmount: '',
    productSearch: '',
    category: 'all',
  })
  const [items, setItems] = useState([])
  const [saving, setSaving] = useState(false)

  const filteredProducts = products.filter((product) => {
    const query = form.productSearch.trim().toLowerCase()
    return (!query || `${product.name} ${product.code}`.toLowerCase().includes(query)) &&
      (form.category === 'all' || product.categoryId === form.category)
  })

  const selectedCustomer = customers.find((customer) => customer.id === form.customerId)
  const farmerType = normalizeFarmerType(selectedCustomer?.customerType)
  const subtotal = items.reduce((sum, item) => sum + Number(item.qty || 0) * Number(item.price || 0), 0)
  const tax = items.reduce((sum, item) => sum + (Number(item.qty || 0) * Number(item.price || 0) * Number(item.taxPct || 0)) / 100, 0)
  const subsidy = calculateSubsidy({
    subtotal,
    taxTotal: tax,
    farmerType,
    subsidyRate: getFarmerSubsidyRate(farmerType),
    subsidyAmount: form.subsidyAmount,
  })
  const advance = Math.min(subsidy.payable, Math.max(0, Number(form.advance || 0)))
  const due = Math.max(0, subsidy.payable - advance)
  const routePrefix = location.pathname.startsWith('/firms/') && currentFirmId
    ? `/firms/${currentFirmId}/workspace`
    : ''
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }))

  useEffect(() => {
    let active = true
    if (!currentFirmId) {
      // Keep the legacy compatibility route on its in-memory account list.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAccounts(getAccounts())
      setAccountsLoading(false)
      setAccountsError(null)
      return () => { active = false }
    }

    setAccountsLoading(true)
    listAccountsRemote(currentFirmId)
      .then((rows) => {
        if (active) {
          setAccounts(rows.filter((account) => String(account.status ?? 'active').toLowerCase() !== 'inactive'))
          setAccountsError(null)
        }
      })
      .catch((cause) => {
        if (active) {
          setAccounts([])
          setAccountsError(cause)
        }
      })
      .finally(() => {
        if (active) setAccountsLoading(false)
      })
    return () => { active = false }
  }, [currentFirmId])

  useEffect(() => {
    if (!form.advanceAccountId && accounts[0]?.id) {
      // Select the first firm-scoped account after it has loaded.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setField('advanceAccountId', accounts[0].id)
    }
  }, [accounts, form.advanceAccountId])

  const handleCustomerSaved = async (customer) => {
    const refreshedCustomers = await refreshCustomers()
    const savedCustomer = refreshedCustomers.find((entry) => entry.id === customer.id) ?? customer
    setField('customerId', savedCustomer.id)
    setField('subsidyAmount', '')
    setShowCustomerForm(false)
  }

  const handleCustomerChange = (customerId) => {
    setForm((current) => ({ ...current, customerId, subsidyAmount: '' }))
  }

  const addProduct = (product) => {
    setItems((current) => {
      const existingIndex = current.findIndex((item) => item.productId === product.id)
      if (existingIndex !== -1) {
        return current.map((item, index) => index === existingIndex ? { ...item, qty: Number(item.qty || 0) + 1 } : item)
      }
      return [...current, {
        ...EMPTY_ITEM,
        productId: product.id,
        name: product.name,
        code: product.code,
        qty: 1,
        price: product.sellingPrice ?? 0,
        taxPct: Number(product.taxPct ?? 18),
        unit: product.unit ?? 'nos',
        image: product.image,
      }]
    })
    toast.success('Product has been added to cart')
  }

  const updateItem = (index, field, value) => {
    setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item))
  }

  const removeItem = (index) => {
    if (!window.confirm('Are you sure you want to delete this item?')) return
    setItems((current) => current.filter((_item, itemIndex) => itemIndex !== index))
  }

  const submit = async (event) => {
    event.preventDefault()
    if (saving) return
    if (customersLoading || catalogueLoading || !form.customerId || !form.orderType || items.length === 0) {
      toast.error('Select a customer, document type, and at least one product')
      return
    }
    if (items.some((item) => Number(item.qty) <= 0)) {
      toast.error('Product quantity must be greater than zero')
      return
    }
    if (Number(form.subsidyAmount || subsidy.amount) > subsidy.grossTotal) {
      toast.error('Subsidy cannot be greater than the gross bill amount')
      return
    }
    if (Number(form.advance || 0) > subsidy.payable) {
      toast.error('Advance cannot be greater than the customer payable amount')
      return
    }
    if (effectiveMode === 'sale' && Number(form.advance || 0) > 0 && (!form.advanceAccountId || accountsLoading || accounts.length === 0)) {
      toast.error('Select an account for the advance payment')
      return
    }

    setSaving(true)
    const payload = {
      customerId: form.customerId,
      customerName: selectedCustomer?.name ?? 'Customer',
      farmerType,
      items: items.map((item) => ({ ...item, qty: Number(item.qty), quantity: Number(item.qty), price: Number(item.price), taxPct: Number(item.taxPct || 0) })),
      advance,
      advanceAccountId: form.advanceAccountId,
      subsidyRate: subsidy.rate,
      subsidyAmount: subsidy.amount,
      grossTotal: subsidy.grossTotal,
      date: form.date,
      saleDate: `${form.date}T00:00:00.000Z`,
      expectedDelivery: `${form.date}T00:00:00.000Z`,
      notes: form.notes,
      type: form.orderType,
      reference: form.reference,
      documentNumber: form.reference,
      paymentType: form.paymentType,
      paymentMode: form.paymentType,
      buyerType: farmerType,
      saleType: 'Retail',
      orderType: form.orderType,
    }

    try {
      if (effectiveMode === 'sale') {
        if (currentFirmId) await createSaleRemote(currentFirmId, payload)
        else createSale(payload)
      } else if (currentFirmId) {
        await createSalesOrderRemote(currentFirmId, payload)
      } else {
        createSalesOrder(payload)
      }
      toast.success(effectiveMode === 'sale' ? 'Sale saved' : 'Sales order created')
      onClose?.()
      const destination = effectiveMode === 'sale'
        ? 'sales'
        : searchParams.get('source') === 'orders' ? 'orders' : 'sales-orders'
      navigate(`${routePrefix}/${destination}`)
    } catch (error) {
      toast.error(error?.message ?? 'Could not save the sale')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="recorded-order-page">
      <div className="recorded-order-page__titlebar">
        <button type="button" className="recorded-back-button" onClick={() => onClose ? onClose() : navigate(-1)}><ArrowLeft size={13} /> Back</button>
        <h1>{effectiveMode === 'sale' ? 'Create Sale' : 'Create Sales Order'}</h1>
      </div>

      <form onSubmit={submit}>
        <section className="recorded-order-card">
          {catalogueError && <div className="recorded-order-form-error" role="alert">Could not load products: {catalogueError.message}</div>}
          {accountsError && <div className="recorded-order-form-error" role="alert">Could not load payment accounts: {accountsError.message}</div>}
          <div className="recorded-order-grid recorded-order-grid--top">
            <Field label="Date" required><input type="date" value={form.date} onChange={(event) => setField('date', event.target.value)} /></Field>
            <Field
              label="Customer"
              required
              action={hasModulePermission(currentUser, 'Customers', 'create') ? <button type="button" className="recorded-add-customer-button" onClick={() => setShowCustomerForm(true)} aria-label="Add new customer" title="Add new customer"><Plus size={11} /></button> : null}
            >
              <select value={form.customerId} onChange={(event) => handleCustomerChange(event.target.value)} disabled={customersLoading}>
                <option value="">{customersLoading ? 'Loading customers…' : 'Select a customer'}</option>
                {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · {customer.customerType}</option>)}
              </select>
            </Field>
            <Field label="Document type" required><select value={form.orderType} onChange={(event) => setField('orderType', event.target.value)}><option>Invoice</option><option>Challan</option></select></Field>
          </div>

          <div className="recorded-order-items">
            <div className="recorded-order-items__head"><span>Image</span><span>Product</span><span>Quantity</span><span>Price</span><span>Subtotal</span><span>Action</span></div>
            {items.length === 0 && <div className="recorded-order-items__empty">Add products from the catalogue</div>}
            {items.map((item, index) => (
              <div className="recorded-order-items__row" key={item.productId}>
                <img className="recorded-order-product-image" src={item.image || productImageUrl()} alt="" />
                <span className="recorded-order-items__name">{item.name}</span>
                <span className="recorded-quantity-control"><button type="button" onClick={() => updateItem(index, 'qty', Math.max(1, Number(item.qty) - 1))} aria-label="Decrease quantity"><Minus size={11} /></button><input type="number" min="1" value={item.qty} onChange={(event) => updateItem(index, 'qty', event.target.value)} aria-label={`Quantity for ${item.name}`} /><button type="button" onClick={() => updateItem(index, 'qty', Number(item.qty) + 1)} aria-label="Increase quantity"><Plus size={11} /></button></span>
                <input type="number" min="0" step="0.01" value={item.price} onChange={(event) => updateItem(index, 'price', event.target.value)} aria-label={`Price for ${item.name}`} />
                <span>{formatMoney(Number(item.qty || 0) * Number(item.price || 0))}</span>
                <button type="button" className="recorded-delete-button" onClick={() => removeItem(index)} aria-label={`Delete ${item.name}`} title="Delete item"><Trash2 size={13} /></button>
              </div>
            ))}
            <div className="recorded-order-totals">
              <span>Total product lines</span><b>{items.length}</b>
              <span>Product subtotal</span><b>{formatMoney(subtotal)}</b>
              <span>Tax</span><b>{formatMoney(tax)}</b>
              <span>Gross bill</span><b>{formatMoney(subsidy.grossTotal)}</b>
              <span>Subsidy ({subsidy.rate}%)</span>
              <input type="number" min="0" max={subsidy.grossTotal} step="0.01" value={form.subsidyAmount === '' ? subsidy.defaultAmount.toFixed(2) : form.subsidyAmount} onChange={(event) => setField('subsidyAmount', event.target.value)} aria-label="Editable subsidy amount" />
              <span>Customer payable</span><strong>{formatMoney(subsidy.payable)}</strong>
              <span>Advance paid</span><b>{formatMoney(advance)}</b>
              <span>Due amount</span><strong className="recorded-order-totals__due">{formatMoney(due)}</strong>
            </div>
          </div>

          <div className="recorded-order-grid recorded-order-grid--lower">
            <Field label="Payment mode" required><select value={form.paymentType} onChange={(event) => setField('paymentType', event.target.value)}><option>Cash</option><option>Bank Transfer</option><option>UPI / Digital Wallet</option><option>Cheque</option></select></Field>
            <Field label="Advance paid"><input type="number" min="0" step="0.01" value={form.advance} onChange={(event) => setField('advance', event.target.value)} /></Field>
            <Field label="Advance account"><select value={form.advanceAccountId} onChange={(event) => setField('advanceAccountId', event.target.value)} disabled={accountsLoading || accounts.length === 0}><option value="">{accountsLoading ? 'Loading accounts…' : accounts.length === 0 ? 'No accounts available' : 'Select account'}</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></Field>
            <Field label="Reference"><input value={form.reference} onChange={(event) => setField('reference', event.target.value)} placeholder="Optional reference" /></Field>
            <Field label="Notes" className="is-wide"><textarea rows="3" value={form.notes} onChange={(event) => setField('notes', event.target.value)} placeholder="Optional notes" /></Field>
          </div>
          <div className="recorded-order-submit"><button type="submit" className="recorded-primary-button" disabled={saving || customersLoading || catalogueLoading || (effectiveMode === 'sale' && accountsLoading)}>{saving ? 'Saving…' : effectiveMode === 'sale' ? 'Save Sale' : 'Place Order'}</button></div>
        </section>
      </form>

      <section className="recorded-order-card recorded-products-list">
        <h2>Products List</h2>
        <div className="recorded-products-list__filters">
          <input value={form.productSearch} onChange={(event) => setField('productSearch', event.target.value)} placeholder="Search by product name" aria-label="Search products to add" />
          <select value={form.category} onChange={(event) => setField('category', event.target.value)} aria-label="Filter products by category"><option value="all">Filter by category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
        </div>
        <div className="recorded-products-list__table">
          <div className="recorded-products-list__head"><span>No.</span><span>Name</span><span>Category</span><span>Quantity</span><span>Price</span><span>Tax</span><span>Action</span></div>
          {filteredProducts.slice(0, 20).map((product, index) => (
            <div className="recorded-products-list__row" key={product.id}>
              <span>{index + 1}</span>
              <span className="recorded-product-name-cell"><img className="recorded-order-product-image" src={product.image || productImageUrl()} alt="" /><span>{product.name}</span></span>
              <span>{categoriesById[product.categoryId]?.name ?? product.categoryId}</span><span>{product.quantity ?? 0}</span><span>{formatMoney(product.sellingPrice)}</span><span>{product.taxPct ?? 0}%</span>
              <button type="button" className="recorded-cart-button" onClick={() => addProduct(product)} aria-label={`Add ${product.name} to cart`}><ShoppingCart size={13} /></button>
            </div>
          ))}
          {filteredProducts.length === 0 && <p className="recorded-products-list__empty">No products found.</p>}
        </div>
      </section>

      {showCustomerForm && (
        <CustomerForm
          onClose={() => setShowCustomerForm(false)}
          onSave={handleCustomerSaved}
        />
      )}
    </div>
  )
}

function Field({ label, children, required, action, className = '' }) {
  return (
    <label className={['recorded-order-field', className].filter(Boolean).join(' ')}>
      <span className="recorded-order-field__label">{label}{required && <b> *</b>}</span>
      {action ? <span className="recorded-order-field__control">{children}{action}</span> : children}
    </label>
  )
}
