import { useCallback, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Edit, Power, Trash2 } from 'lucide-react'
import { Badge, Button, Card, CardBody, ConfirmDialog, useToast } from '../../../components/ui'
import { useFirmContext } from '../../../context/hooks'
import useFirmResource from '../../../hooks/useFirmResource'
import useFirmQuery from '../../../hooks/useFirmQuery'
import { errorMessage } from '../../../core/api/firmApi'
import { getProductStockHistoryRemote } from '../services/productService'
import { formatDate, formatPrice } from '../utils/productUtils'
import ProductForm from '../components/ProductForm'
import ProductDetailsCard from '../components/ProductDetailsCard'
import { useProducts } from '../hooks/useProducts'
import '../styles/products.css'

const TABS = ['Stock History', 'Price History']

const STOCK_TYPE_VARIANTS = {
  IN: 'success',
  OUT: 'danger',
  ADJUST: 'warning',
}

const STOCK_TYPE_LABELS = {
  IN: 'Stock In',
  OUT: 'Stock Out',
  ADJUST: 'Adjustment',
}

const PRICE_TYPE_VARIANTS = {
  NEW_PRICE: 'info',
  OLD_PRICE: 'neutral',
}

function normalizeStockType(type) {
  if (type === 'stock-in') return 'IN'
  if (type === 'stock-out') return 'OUT'
  if (type === 'adjustment') return 'ADJUST'
  return type
}

export default function ProductDetailsPage() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const { currentFirmId, currentFirm } = useFirmContext()
  const { items: categories } = useFirmResource('categories')
  const routePrefix = location.pathname.startsWith('/firms/') && currentFirmId
    ? `/firms/${currentFirmId}/workspace`
    : ''
  const {
    getProductById,
    saveProduct,
    canEditProduct,
    deleteProduct,
    toggleProductStatus,
    loading: productsLoading,
    error: productsError,
  } = useProducts()
  const categoriesById = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category])),
    [categories],
  )

  const product = getProductById(productId)
  const canEditProductRecord = product ? canEditProduct(product.id, 'edit') : false
  const canDeleteProductRecord = product ? canEditProduct(product.id, 'delete') : false
  const historyFetcher = useCallback((firmId) => getProductStockHistoryRemote(firmId, productId), [productId])
  const {
    data: stockHistory = [],
    loading: historyLoading,
    error: historyError,
    refresh: refreshHistory,
  } = useFirmQuery(historyFetcher, [productId], { initialData: [] })
  const priceHistory = []
  const hasHistory = true

  const [tab, setTab] = useState(TABS[0])
  const [isEditing, setIsEditing] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const handleSaveProduct = async (productData) => {
    if (product?.id && canEditProductRecord) {
      try {
        const updated = await saveProduct(product.id, productData)
        if (updated) {
          toast.success('Product updated')
          setIsEditing(false)
        }
        return updated
      } catch (cause) {
        toast.error(errorMessage(cause, 'The product could not be updated'))
        return null
      }
    }
    return null
  }

  const handleToggleStatus = async () => {
    if (!canEditProductRecord || !product) return
    try {
      const updated = await toggleProductStatus(product.id)
      if (updated) toast.success('Product status updated')
    } catch (cause) {
      toast.error(errorMessage(cause, 'The product status could not be updated'))
    }
  }

  const handleDelete = async () => {
    if (!canDeleteProductRecord || !product) return
    try {
      const deleted = await deleteProduct(product.id)
      if (!deleted) {
        toast.error('The product could not be deleted')
        return
      }
      toast.success('Product deleted')
      navigate(`${routePrefix}/products`)
    } catch (cause) {
      toast.error(errorMessage(cause, 'The product could not be deleted'))
    }
  }

  if (productsLoading) {
    return <div className="products-page"><p className="products-empty" role="status">Loading product…</p></div>
  }

  if (productsError && !product) {
    return <div className="products-page"><p className="products-empty" role="alert">{errorMessage(productsError, 'Unable to load product.')}</p><Button variant="secondary" onClick={() => navigate(`${routePrefix}/products`)}>Back to Products</Button></div>
  }

  if (!product) {
    return (
      <div className="products-page">
        <div className="products-details-empty">
          <Button variant="secondary" size="sm" leadingIcon={<ArrowLeft size={14} />} onClick={() => navigate(`${routePrefix}/products`)}>
            Back to Products
          </Button>
          <h2>Product not found</h2>
          <p>We could not find the product you requested.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="products-page recorded-product-details-page">
      <header className="recorded-product-details__intro">
        <div>
          <h1>{product.name}</h1>
          <p>
            <button type="button" onClick={() => navigate(`${routePrefix}/products`)}>Products</button>
            <span aria-hidden="true">›</span>
            <span>{product.id}</span>
          </p>
        </div>
        {canEditProductRecord && (
          <div className="recorded-product-details__actions">
            <Button variant="secondary" size="sm" onClick={handleToggleStatus} leadingIcon={<Power size={13} />}>
              {product.status === 'active' ? 'Deactivate' : 'Activate'}
            </Button>
            <Button size="sm" onClick={() => setIsEditing(true)} leadingIcon={<Edit size={13} />}>
              Edit Product
            </Button>
            {canDeleteProductRecord && (
              <Button variant="danger" size="sm" onClick={() => setShowDeleteConfirm(true)} leadingIcon={<Trash2 size={13} />}>
                Delete Product
              </Button>
            )}
          </div>
        )}
      </header>

      <ProductDetailsCard
        product={product}
        categoryName={categoriesById[product.categoryId]?.name ?? '—'}
        firmName={currentFirm?.name ?? product.firmId}
      />

      {hasHistory && (
        <>
          <div className="products-details-tabs" role="tablist" aria-label="Product history">
            {TABS.map((tabName) => (
              <button
                key={tabName}
                type="button"
                role="tab"
                aria-selected={tab === tabName}
                className={['products-details-tab', tab === tabName && 'products-details-tab--active'].filter(Boolean).join(' ')}
                onClick={() => setTab(tabName)}
              >
                {tabName}
              </button>
            ))}
          </div>

          {tab === 'Stock History' && (
            <Card className="products-details-card">
              <CardBody>
                <div className="products-details-card__title">
                  <h2>Stock History</h2>
                  <Button variant="secondary" size="sm" onClick={refreshHistory} disabled={historyLoading}>Refresh</Button>
                </div>
                <div className="products-stock-history">
                  {historyLoading ? (
                    <p className="products-empty">Loading stock history…</p>
                  ) : historyError ? (
                    <p className="products-empty">{errorMessage(historyError, 'Unable to load stock history.')}</p>
                  ) : stockHistory.length === 0 ? (
                    <p className="products-empty">No stock history records for this product.</p>
                  ) : (
                    stockHistory.map((entry) => (
                      <div key={entry.id} className="products-stock-history__item">
                        <div className="products-stock-history__type">
                          <Badge variant={STOCK_TYPE_VARIANTS[normalizeStockType(entry.type)] ?? 'neutral'} size="sm">
                            {STOCK_TYPE_LABELS[normalizeStockType(entry.type)] ?? entry.type}
                          </Badge>
                          <span className="products-stock-history__date">{formatDate(entry.date)}</span>
                        </div>
                        <div className="products-stock-history__qty">
                          <strong>{entry.qty > 0 ? '+' : ''}{entry.qty}</strong> {product.unit}

                        </div>
                        <p className="products-stock-history__note">
                          {entry.reason || entry.notes || ''}
                          {entry.reference ? ` · Ref ${entry.reference}` : ''}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </CardBody>
            </Card>
          )}

          {tab === 'Price History' && (
            <Card className="products-details-card">
              <CardBody>
                <h2 className="products-details-card__title">Price History</h2>
                <div className="products-price-history">
                  {priceHistory.length === 0 ? (
                    <p className="products-empty">No price history records for this product.</p>
                  ) : (
                    priceHistory.map((entry) => (
                      <div key={entry.id} className="products-price-history__item">
                        <div className="products-price-history__type">
                          <Badge variant={PRICE_TYPE_VARIANTS[entry.type] ?? 'info'} size="sm">
                            {entry.type}
                          </Badge>
                          <span className="products-price-history__date">{formatDate(entry.date)}</span>
                        </div>
                        <div className="products-price-history__prices">
                          <span className="products-price-history__from">{formatPrice(entry.oldValue)}</span>
                          <span className="products-price-history__arrow" aria-hidden="true">→</span>
                          <span className="products-price-history__to">{formatPrice(entry.newValue)}</span>
                          {entry.mrp ? <span className="products-price-history__mrp">MRP {formatPrice(entry.mrp)}</span> : null}
                        </div>
                        {entry.note && <p className="products-price-history__note">{entry.note}</p>}
                      </div>
                    ))
                  )}
                </div>
              </CardBody>
            </Card>
          )}
        </>
      )}

      <div className="recorded-product-details__footer-actions">
        <Button variant="secondary" onClick={() => navigate(`${routePrefix}/products`)} leadingIcon={<ArrowLeft size={14} />}>
          Back
        </Button>
      </div>

      {isEditing && (
        <ProductForm
          mode="edit"
          product={product}
          categories={categories}
          onClose={() => setIsEditing(false)}
          onSubmit={handleSaveProduct}
        />
      )}

      <ConfirmDialog
        open={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Delete product?"
        description={`${product.name} will be removed from the product list. This action cannot be undone.`}
        confirmLabel="Delete Product"
        cancelLabel="Cancel"
        tone="danger"
      />
    </div>
  )
}
