import { createOne, deleteOne, listAll, updateOne } from '../../core/api/firmApi'
import { normalizeVendor, toVendorInput } from '../../core/api/normalizers'

export function listVendorsRemote(firmId, params = {}) {
  return listAll(firmId, 'vendors', params, { normalize: normalizeVendor })
}

export function createVendorRemote(firmId, data) {
  return createOne(firmId, 'vendors', toVendorInput(data, { isCreate: true }), normalizeVendor)
}

export function updateVendorRemote(firmId, vendorId, data) {
  return updateOne(firmId, 'vendors', vendorId, toVendorInput(data), normalizeVendor)
}

export function deleteVendorRemote(firmId, vendorId) {
  return deleteOne(firmId, 'vendors', vendorId)
}
