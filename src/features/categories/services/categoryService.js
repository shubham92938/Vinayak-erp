import { createOne, deleteOne, updateOne } from '../../../core/api/firmApi'
import { normalizeCategory } from '../../../core/api/normalizers'
import { searchMatches } from '../../../utils/search'

export const CATEGORY_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

export function filterCategories(categories, filters = {}) {
  const { search, status } = filters
  const query = String(search ?? '').trim().toLocaleLowerCase()
  return categories.filter((category) => {
    if (query && !searchMatches(query, [category.name, category.code, category.description])) return false
    if (status && status !== 'all' && category.status !== status) return false
    return true
  })
}

export async function createCategoryRemote(firmId, data) {
  return createOne(firmId, 'categories', {
    name: String(data.name ?? '').trim(),
    code: String(data.code ?? '').trim().toUpperCase(),
    description: String(data.description ?? '').trim(),
    status: String(data.status ?? 'active').toLowerCase(),
  }, normalizeCategory)
}

export async function updateCategoryRemote(firmId, categoryId, data) {
  return updateOne(firmId, 'categories', categoryId, {
    name: String(data.name ?? '').trim(),
    code: String(data.code ?? '').trim().toUpperCase(),
    description: String(data.description ?? '').trim(),
    status: String(data.status ?? 'active').toLowerCase(),
  }, normalizeCategory)
}

export async function deleteCategoryRemote(firmId, categoryId) {
  return deleteOne(firmId, 'categories', categoryId)
}

export function validateCategory({ name, code }) {
  const errors = {}
  if (!String(name ?? '').trim()) errors.name = 'Category name is required'
  if (!String(code ?? '').trim()) errors.code = 'Category code is required'
  return errors
}

export function getCategories() {
  return []
}

export function getCategoriesWithProductCounts() {
  return []
}
