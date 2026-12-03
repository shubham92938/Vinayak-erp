import { getStockStatus as getProductStockStatus } from '../../products/utils/productUtils'
import {
  createAdjustmentRemote,
  createStockInRemote,
  createStockOutRemote,
  createTransferRemote,
  getProductHistoryRemote,
  listInventoryRemote,
  listStockMovementsRemote,
} from './inventoryApiService'

export function getStockStatus(product) {
  const status = getProductStockStatus(product)
  if (status === 'in-stock') return 'In Stock'
  if (status === 'low-stock') return 'Low Stock'
  if (status === 'out-of-stock') return 'Out of Stock'
  return 'Untracked'
}

export function getStockTable(products = []) {
  return products.map((product) => ({
    ...product,
    categoryName: product.categoryName ?? product.categoryId ?? '',
    availableQuantity: Number(product.quantity ?? 0),
    stockStatus: getStockStatus(product),
  }))
}

export {
  createAdjustmentRemote as createAdjustment,
  createStockInRemote as createStockIn,
  createStockOutRemote as createStockOut,
  createTransferRemote as createTransfer,
  getProductHistoryRemote as getStockHistoryRemote,
  listInventoryRemote,
  listStockMovementsRemote,
}
