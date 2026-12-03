import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiGet } from '../../../core/apiClient'
import { useFirmContext } from '../../../context/hooks'
import { getProducts as getLocalProducts } from '../../products/services/productService'
import { getCategories as getLocalCategories } from '../../categories/services/categoryService'

function encode(value) {
  return encodeURIComponent(value)
}

function normalizeProduct(raw) {
  const image = raw.image?.url ?? raw.imageUrl ?? raw.image ?? null
  return {
    ...raw,
    id: raw.id ?? raw._id,
    name: raw.name ?? '',
    code: raw.code ?? '',
    categoryId: raw.categoryId ?? '',
    unit: raw.unit ?? 'nos',
    quantity: Number(raw.quantity ?? 0),
    sellingPrice: Number(raw.sellingPrice ?? raw.selling_price ?? 0),
    buyingPrice: Number(raw.buyingPrice ?? 0),
    // Existing sales use an 18% default when the product master does not
    // provide a tax rate. Keep that behaviour for the remote catalogue too.
    taxPct: Number(raw.taxPct ?? 18),
    image,
  }
}

async function listProductsRemote(firmId) {
  const result = await apiGet(`/firms/${encode(firmId)}/products?page=1&pageSize=200`)
  return (Array.isArray(result.data) ? result.data : []).map(normalizeProduct)
}

async function listCategoriesRemote(firmId) {
  const result = await apiGet(`/firms/${encode(firmId)}/categories?page=1&pageSize=200`)
  return Array.isArray(result.data) ? result.data : []
}

export default function useSalesCatalogue() {
  const { currentFirmId } = useFirmContext()
  const [products, setProducts] = useState(() => currentFirmId ? [] : getLocalProducts())
  const [categories, setCategories] = useState(() => currentFirmId ? [] : getLocalCategories())
  const [loading, setLoading] = useState(Boolean(currentFirmId))
  const [error, setError] = useState(null)
  const [version, setVersion] = useState(0)

  const refresh = useCallback(async () => {
    if (!currentFirmId) {
      setProducts(getLocalProducts())
      setCategories(getLocalCategories())
      setLoading(false)
      setError(null)
      return
    }

    setLoading(true)
    try {
      const [productRows, categoryRows] = await Promise.all([
        listProductsRemote(currentFirmId),
        listCategoriesRemote(currentFirmId),
      ])
      setProducts(productRows)
      setCategories(categoryRows)
      setError(null)
    } catch (cause) {
      setProducts([])
      setCategories([])
      setError(cause)
    } finally {
      setLoading(false)
    }
  }, [currentFirmId])

  useEffect(() => {
    // Synchronize the sale catalogue with the selected firm/API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh()
  }, [refresh, version])

  const sortedCategories = useMemo(
    () => [...categories].sort((first, second) => (first.recordedOrder ?? 999) - (second.recordedOrder ?? 999)),
    [categories],
  )

  return { products, categories: sortedCategories, loading, error, refresh: () => setVersion((value) => value + 1) }
}
