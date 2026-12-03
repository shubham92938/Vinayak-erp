import { useMemo } from 'react'
import useFirmResource from '../../../hooks/useFirmResource'

export default function useSalesCatalogue() {
  const products = useFirmResource('products')
  const categories = useFirmResource('categories')
  const normalizedProducts = useMemo(() => products.items.map((product) => ({
    ...product,
    taxPct: Number(product.taxPct ?? 0),
  })), [products.items])
  const sortedCategories = useMemo(
    () => [...categories.items].sort((left, right) => (left.name ?? '').localeCompare(right.name ?? '')),
    [categories.items],
  )
  return {
    products: normalizedProducts,
    categories: sortedCategories,
    loading: products.loading || categories.loading,
    error: products.error ?? categories.error,
    refresh: () => Promise.all([products.refresh(), categories.refresh()]),
  }
}
