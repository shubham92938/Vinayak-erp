import { getOne, getPath, listAll, postAction } from '../../../core/api/firmApi'
import { normalizeProduct, normalizeStockMovement } from '../../../core/api/normalizers'

export async function listInventoryRemote(firmId, params = {}) {
  return listAll(firmId, 'inventory', params, { normalize: normalizeProduct })
}

export async function getInventoryProductRemote(firmId, productId) {
  return getOne(firmId, 'products', productId, normalizeProduct)
}

export async function listStockMovementsRemote(firmId, params = {}) {
  return listAll(firmId, 'inventory/stock-movements', params, { normalize: normalizeStockMovement })
}

export async function createStockInRemote(firmId, data) {
  return postAction(firmId, 'inventory/stock-in', {
    productId: data.productId,
    quantity: Number(data.quantity ?? data.qty),
    notes: data.notes ?? data.reason ?? '',
    referenceType: data.referenceType,
    referenceId: data.referenceId,
    movementDate: data.movementDate,
  }, (result) => ({ ...result, product: normalizeProduct(result.product), movement: normalizeStockMovement(result.movement) }))
}

export async function createStockOutRemote(firmId, data) {
  return postAction(firmId, 'inventory/stock-out', {
    productId: data.productId,
    quantity: Number(data.quantity ?? data.qty),
    notes: data.notes ?? data.reason ?? '',
    referenceType: data.referenceType,
    referenceId: data.referenceId,
    movementDate: data.movementDate,
  }, (result) => ({ ...result, product: normalizeProduct(result.product), movement: normalizeStockMovement(result.movement) }))
}

export async function createAdjustmentRemote(firmId, data) {
  return postAction(firmId, 'inventory/adjustments', {
    productId: data.productId,
    newQuantity: Number(data.newQuantity),
    reason: data.reason ?? '',
    movementDate: data.movementDate,
  }, (result) => ({ ...result, product: normalizeProduct(result.product), movement: normalizeStockMovement(result.movement) }))
}

export async function createTransferRemote(firmId, data) {
  return postAction(firmId, 'inventory/transfers', {
    fromProductId: data.fromProductId,
    toProductId: data.toProductId,
    quantity: Number(data.quantity ?? data.qty),
    notes: data.notes ?? '',
    movementDate: data.movementDate,
  }, (result) => ({
    ...result,
    from: normalizeProduct(result.from),
    to: normalizeProduct(result.to),
    movementOut: normalizeStockMovement(result.movementOut),
    movementIn: normalizeStockMovement(result.movementIn),
  }))
}

export async function getProductHistoryRemote(firmId, productId) {
  const result = await getPath(firmId, `inventory/products/${productId}/history`)
  return {
    product: normalizeProduct(result.data?.product),
    movements: (result.data?.movements ?? []).map(normalizeStockMovement),
  }
}
