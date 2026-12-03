import { useCallback, useMemo, useState } from 'react'
import { useAuth, useFirmContext } from '../../../context/hooks'
import {
  canAccessRecord,
  enforceCreateFirmId,
} from '../../../core/accessControl'
import {
  createProductRemote,
  deleteProductRemote,
  getProductStockHistoryRemote,
  updateProductRemote,
} from '../services/productService'
import useFirmResource from '../../../hooks/useFirmResource'
import {
  filterProducts,
  getStockStatus,
} from '../utils/productUtils'
import { removeResourceItem, upsertResourceItem } from '../../../core/firmResources'

const initialFilters = {
  search: '',
  firmId: 'all',
  categoryId: 'all',
  status: 'all',
  stockStatus: 'all',
  fromDate: '',
  toDate: '',
}

export function useProducts({ categoriesById = {}, firmsById = {} } = {}) {
  const { currentUser } = useAuth()
  const { currentFirmId, currentFirm } = useFirmContext()
  const { items: allProducts, loading, error, refresh } = useFirmResource('products')
  const [filters, setFilters] = useState(initialFilters)

  const visibleProducts = useMemo(
    () => filterProducts(allProducts, { ...filters, firmId: 'all' }, { categoriesById, firmsById }),
    [allProducts, categoriesById, firmsById, filters],
  )

  const canEditProduct = useCallback((productId, action = 'edit') => {
    const product = allProducts.find((entry) => entry.id === productId)
    return Boolean(product && canAccessRecord(currentUser, product, 'Products', action))
  }, [allProducts, currentUser])

  const saveProduct = useCallback(async (productId, productData) => {
    const existing = allProducts.find((entry) => entry.id === productId)
    if (!currentFirmId || !existing || !canEditProduct(productId, 'edit')) return null
    const updated = await updateProductRemote(currentFirmId, productId, productData)
    upsertResourceItem('products', updated, currentFirmId)
    return updated
  }, [allProducts, canEditProduct, currentFirmId])

  const createProduct = useCallback(async (productData) => {
    const firmId = enforceCreateFirmId(currentUser, currentFirmId, 'Products')
    if (!firmId || !canAccessRecord(currentUser, { firmId }, 'Products', 'create')) return null
    const created = await createProductRemote(firmId, {
      ...productData,
      minStock: productData.minStock === '' || productData.minStock === undefined
        ? currentFirm?.settings?.defaultMinStock ?? 0
        : productData.minStock,
    })
    upsertResourceItem('products', created, firmId)
    return created
  }, [currentFirm, currentFirmId, currentUser])

  const deleteProduct = useCallback(async (productId) => {
    if (!currentFirmId || !canEditProduct(productId, 'delete')) return null
    await deleteProductRemote(currentFirmId, productId)
    removeResourceItem('products', productId, currentFirmId)
    return productId
  }, [canEditProduct, currentFirmId])

  const toggleProductStatus = useCallback(async (productId) => {
    const product = allProducts.find((entry) => entry.id === productId)
    if (!currentFirmId || !product || !canEditProduct(productId, 'edit')) return null
    const updated = await updateProductRemote(currentFirmId, productId, { status: product.status === 'active' ? 'inactive' : 'active' })
    upsertResourceItem('products', updated, currentFirmId)
    return updated
  }, [allProducts, canEditProduct, currentFirmId])

  const getStockHistoryFor = useCallback((productId) => {
    if (!currentFirmId) return Promise.resolve([])
    return getProductStockHistoryRemote(currentFirmId, productId)
  }, [currentFirmId])

  const getPriceHistoryFor = useCallback(() => Promise.resolve([]), [])

  return {
    products: visibleProducts,
    allProducts,
    filters,
    setFilters,
    saveProduct,
    createProduct,
    canEditProduct,
    deleteProduct,
    toggleProductStatus,
    refresh,
    loading,
    error,
    getProductById: (productId) => allProducts.find((product) => product.id === productId) ?? null,
    getProductByCode: (code) => allProducts.find((product) => String(product.code).toLowerCase() === String(code).toLowerCase()) ?? null,
    getStockHistoryFor,
    getPriceHistoryFor,
    getStockStatus,
  }
}
