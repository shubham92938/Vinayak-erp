import { createOne, deleteOne, updateOne } from '../../../core/api/firmApi'
import { normalizePriceList } from '../../../core/api/normalizers'

export function buildPriceListRows(products = [], categories = [], selectedPriceList = null) {
  const categoriesById = Object.fromEntries(categories.map((category) => [category.id, category]))
  const pricesByProduct = Object.fromEntries((selectedPriceList?.items ?? []).map((item) => [item.productId, item]))
  return products.map((product) => {
    const priceItem = pricesByProduct[product.id]
    return {
      ...product,
      productId: product.id,
      category: categoriesById[product.categoryId]?.name ?? '—',
      priceListPrice: priceItem?.price,
      discount: priceItem?.discount,
      tax: priceItem?.tax,
      displayedPrice: priceItem?.price ?? product.sellingPrice,
    }
  })
}

export async function createPriceListRemote(firmId, data) {
  return createOne(firmId, 'price-lists', data, normalizePriceList)
}

export async function updatePriceListRemote(firmId, id, data) {
  return updateOne(firmId, 'price-lists', id, data, normalizePriceList)
}

export async function deletePriceListRemote(firmId, id) {
  return deleteOne(firmId, 'price-lists', id)
}
