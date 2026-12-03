import { Plus } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { Button, ConfirmDialog, Modal, useToast } from '../../../components/ui'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { errorMessage } from '../../../core/api/firmApi'
import useFirmResource from '../../../hooks/useFirmResource'
import CategoryForm from '../components/CategoryForm'
import CategoryTable from '../components/CategoryTable'
import { useCategories } from '../hooks/useCategories'
import '../styles/categories.css'

export default function CategoriesPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const routePrefix = location.pathname.startsWith('/firms/') && currentFirmId
    ? `/firms/${currentFirmId}/workspace`
    : ''
  const canCreateCategories = hasModulePermission(currentUser, 'Categories', 'create')
  const canEditCategories = hasModulePermission(currentUser, 'Categories', 'edit')
  const canDeleteCategories = hasModulePermission(currentUser, 'Categories', 'delete')
  const {
    categories,
    filters,
    setFilters,
    createCategory,
    deleteCategory,
    loading,
    error,
  } = useCategories()
  const { items: products } = useFirmResource('products')
  const [confirmState, setConfirmState] = useState(null)
  const [showCreateForm, setShowCreateForm] = useState(false)

  const handleDelete = async (categoryId) => {
    if (!canDeleteCategories) return
    try {
      const result = await deleteCategory(categoryId)
      if (result.deleted) toast.success('Category deleted')
    } catch (cause) {
      toast.error(errorMessage(cause, 'Could not delete category'))
    }
  }

  const requestDelete = (categoryId) => {
    if (!canDeleteCategories) return
    setConfirmState({ category: categories.find((entry) => entry.id === categoryId) })
  }

  const handleCreate = async (categoryData) => {
    if (!canCreateCategories) return null
    const created = await createCategory(categoryData)
    if (!created) {
      toast.error('The category could not be created')
      return null
    }
    return created
  }

  const showAdvancedFilters = currentUser?.role === 'super_admin'

  return (
    <div className="categories-page recorded-categories-page">
      <section className="recorded-category-surface">
        <header className="recorded-category-header">
          <div>
            <h1>Categories</h1>
            <p className="recorded-category-header__hint">Create, edit, or remove categories without leaving this list.</p>
          </div>
          {canCreateCategories && (
            <Button
              type="button"
              size="sm"
              leadingIcon={<Plus size={15} />}
              onClick={() => setShowCreateForm(true)}
            >
              Create Category
            </Button>
          )}
        </header>

        {error && <p className="categories-empty" role="alert">Could not load categories: {errorMessage(error)}</p>}
        {loading && <p className="categories-empty" role="status">Loading categories…</p>}

        <CategoryTable
          categories={categories}
          filters={filters}
          onFiltersChange={setFilters}
          onRowEdit={(id) => navigate(`${routePrefix}/categories/${id}/edit`)}
          onRowDelete={requestDelete}
          canEdit={canEditCategories}
          canDelete={canDeleteCategories}
          showAdvancedFilters={showAdvancedFilters}
        />

        {showCreateForm && (
          <CategoryForm
            mode="add"
            onClose={() => setShowCreateForm(false)}
            onSubmit={handleCreate}
          />
        )}
      </section>

      <ConfirmDialog
        open={Boolean(confirmState) && !confirmState.blocked}
        onClose={() => setConfirmState(null)}
        onConfirm={() => {
          const linked = products.filter((product) => product.categoryId === confirmState?.category?.id)
          if (linked.length > 0) {
            setConfirmState({ blocked: true, category: confirmState.category, products: linked })
            return
          }
          handleDelete(confirmState.category.id)
          setConfirmState(null)
        }}
        title="Remove category?"
        description={`${confirmState?.category?.name ?? ''} will be removed from the category list.`}
        confirmLabel="Remove Category"
        cancelLabel="Cancel"
        tone="danger"
      />

      {confirmState?.blocked && (
        <Modal
          open
          onClose={() => setConfirmState(null)}
          title="Category has products"
          description="This category cannot be deleted yet because products are assigned to it."
          footer={
            <Button variant="secondary" onClick={() => setConfirmState(null)}>
              Close
            </Button>
          }
        >
          <div className="categories-linked-products">
            <strong>Products assigned:</strong>
            <ul>
              {confirmState.products.slice(0, 8).map((product) => (
                <li key={product.id}>{product.name}</li>
              ))}
              {confirmState.products.length > 8 ? (
                <li>+ {confirmState.products.length - 8} more</li>
              ) : null}
            </ul>
            <p>
              Remove or re-assign these products first, or deactivate the
              category instead.
            </p>
          </div>
        </Modal>
      )}
    </div>
  )
}
