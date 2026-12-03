import { createOne, deleteOne, getOne, updateOne, uploadFile } from '../../../core/api/firmApi'
import { normalizeProduct, toProductInput } from '../../../core/api/normalizers'

export function generateUniqueProductCode(_firmId, baseCode = 'PRD') {
  const base = String(baseCode).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '-').slice(0, 16) || 'PRD'
  return `${base}-${Date.now().toString(36).slice(-6).toUpperCase()}`.slice(0, 30)
}

export async function createProductRemote(firmId, productData) {
  const product = await createOne(
    firmId,
    'products',
    toProductInput(productData, { isCreate: true }),
    normalizeProduct,
  )
  if (productData.imageFile) {
    return uploadProductImage(firmId, product.id, productData.imageFile)
  }
  return product
}

export async function updateProductRemote(firmId, productId, productData) {
  const product = await updateOne(
    firmId,
    'products',
    productId,
    toProductInput(productData),
    normalizeProduct,
  )
  if (productData.imageFile) {
    return uploadProductImage(firmId, productId, productData.imageFile)
  }
  return product
}

export async function deleteProductRemote(firmId, productId) {
  return deleteOne(firmId, 'products', productId)
}

export async function getProductRemote(firmId, productId) {
  return getOne(firmId, 'products', productId, normalizeProduct)
}

export async function getProductStockHistoryRemote(firmId, productId) {
  const result = await getOne(firmId, `inventory/products/${productId}/history`, undefined, (value) => value)
  return result?.movements ?? []
}

export async function uploadProductImage(firmId, productId, file) {
  const data = await uploadFile(firmId, `products/${productId}/image`, file)
  return normalizeProduct(data?.product ?? data)
}

export async function deleteProductImageRemote(firmId, productId) {
  return deleteOne(firmId, `products/${productId}/image`, '')
}

// Kept as narrow compatibility helpers for non-workspace callers. Firm pages
// must use the resource hook, never these synchronous demo replacements.
export function getAllProducts() {
  return []
}

export function getProducts() {
  return []
}

export function getProductById() {
  return null
}

export function getProductByCode() {
  return null
}

export function updateProductQuantity() {
  return null
}
