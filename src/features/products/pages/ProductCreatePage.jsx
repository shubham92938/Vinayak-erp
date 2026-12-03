import { useLocation, useNavigate } from 'react-router-dom'
import { useToast } from '../../../components/ui'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import useFirmResource from '../../../hooks/useFirmResource'
import { errorMessage } from '../../../core/api/firmApi'
import ProductForm from '../components/ProductForm'
import { useProducts } from '../hooks/useProducts'
import '../styles/products.css'

/**
 * Keep product creation on its own URL, matching the recorded workflow while
 * retaining the same permission-checked service used by the list and detail
 * surfaces.
 */
export default function ProductCreatePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const routePrefix = location.pathname.startsWith('/firms/') && currentFirmId
    ? `/firms/${currentFirmId}/workspace`
    : ''
  const canCreateProducts = hasModulePermission(currentUser, 'Products', 'create')
  const { items: categories } = useFirmResource('categories')
  const { createProduct } = useProducts()

  const handleSubmit = async (productData) => {
    if (!canCreateProducts) return null

    try {
      const saved = await createProduct(productData)
      if (!saved) {
        toast.error('The product could not be saved')
        return null
      }
      toast.success('Product created')
      return saved
    } catch (cause) {
      toast.error(errorMessage(cause, 'The product could not be saved'))
      return null
    }
  }

  if (!canCreateProducts) {
    return (
      <div className="products-page">
        <div className="products-details-empty">
          <h2>Product creation is restricted</h2>
          <p>You do not have permission to create products in this firm.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="products-page">
      <ProductForm
        mode="add"
        categories={categories}
        onClose={() => navigate(`${routePrefix}/products`)}
        onSubmit={handleSubmit}
      />
    </div>
  )
}
