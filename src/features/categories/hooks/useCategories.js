import { useCallback, useMemo, useState } from 'react'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { canAccessRecord, enforceCreateFirmId } from '../../../core/accessControl'
import {
  removeResourceItem,
  upsertResourceItem,
} from '../../../core/firmResources'
import useFirmResource from '../../../hooks/useFirmResource'
import {
  createCategoryRemote,
  deleteCategoryRemote,
  filterCategories,
  updateCategoryRemote,
} from '../services/categoryService'

const initialFilters = { search: '', firmId: 'all', status: 'all' }

export function useCategories() {
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const { items: allCategories, loading, error, refresh } = useFirmResource('categories')
  const { items: products } = useFirmResource('products')
  const [filters, setFilters] = useState(initialFilters)

  const categoriesWithCounts = useMemo(() => allCategories.map((category) => ({
    ...category,
    productCount: products.filter((product) => product.categoryId === category.id).length,
  })), [allCategories, products])

  const categories = useMemo(
    () => filterCategories(categoriesWithCounts, filters),
    [categoriesWithCounts, filters],
  )

  const saveCategory = useCallback(async (categoryId, data) => {
    const existing = allCategories.find((entry) => entry.id === categoryId)
    if (!currentFirmId || !existing || !canAccessRecord(currentUser, existing, 'Categories', 'edit')) return null
    const updated = await updateCategoryRemote(currentFirmId, categoryId, data)
    upsertResourceItem('categories', updated, currentFirmId)
    return updated
  }, [allCategories, currentFirmId, currentUser])

  const createCategory = useCallback(async (data) => {
    const firmId = enforceCreateFirmId(currentUser, currentFirmId, 'Categories')
    if (!firmId || !canAccessRecord(currentUser, { firmId }, 'Categories', 'create')) return null
    const created = await createCategoryRemote(firmId, data)
    upsertResourceItem('categories', created, firmId)
    return created
  }, [currentFirmId, currentUser])

  const deleteCategory = useCallback(async (categoryId) => {
    const category = allCategories.find((entry) => entry.id === categoryId)
    if (!currentFirmId || !category || !canAccessRecord(currentUser, category, 'Categories', 'delete')) {
      return { deleted: false }
    }
    await deleteCategoryRemote(currentFirmId, categoryId)
    removeResourceItem('categories', categoryId, currentFirmId)
    return { deleted: true }
  }, [allCategories, currentFirmId, currentUser])

  const toggleCategoryStatus = useCallback(async (categoryId) => {
    const category = allCategories.find((entry) => entry.id === categoryId)
    if (!currentFirmId || !category || !canAccessRecord(currentUser, category, 'Categories', 'edit')) return null
    const updated = await updateCategoryRemote(currentFirmId, categoryId, {
      ...category,
      status: category.status === 'active' ? 'inactive' : 'active',
    })
    upsertResourceItem('categories', updated, currentFirmId)
    return updated
  }, [allCategories, currentFirmId, currentUser])

  return {
    categories,
    allCategories: categoriesWithCounts,
    filters,
    setFilters,
    saveCategory,
    createCategory,
    deleteCategory,
    toggleCategoryStatus,
    refresh,
    loading,
    error,
    getCategoryById: (categoryId) => allCategories.find((category) => category.id === categoryId) ?? null,
    getCategoriesWithProductCounts: () => categoriesWithCounts,
  }
}
