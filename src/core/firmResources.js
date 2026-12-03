import { listAll } from './api/firmApi'
import {
  normalizeAccount,
  normalizeCategory,
  normalizeCustomer,
  normalizePriceList,
  normalizeProduct,
  normalizeVendor,
} from './api/normalizers'
import { getActiveFirmId, subscribeToActiveFirm } from './firmContextStore'

export const RESOURCE_DEFS = {
  products: {
    path: 'products',
    normalize: normalizeProduct,
    params: { sortBy: 'name', sortOrder: 'asc' },
  },
  categories: {
    path: 'categories',
    normalize: normalizeCategory,
    params: { sortBy: 'name', sortOrder: 'asc' },
  },
  customers: {
    path: 'customers',
    normalize: normalizeCustomer,
    params: { sortBy: 'name', sortOrder: 'asc' },
  },
  vendors: {
    path: 'vendors',
    normalize: normalizeVendor,
    params: { sortBy: 'name', sortOrder: 'asc' },
  },
  accounts: {
    path: 'accounts',
    normalize: normalizeAccount,
    params: {},
  },
  priceLists: {
    path: 'price-lists',
    normalize: normalizePriceList,
    params: {},
  },
}

const EMPTY = Object.freeze({ status: 'idle', items: Object.freeze([]), error: null })
let firmId = getActiveFirmId()
let entries = {}
const inflight = new Map()
const listeners = new Set()

const emit = () => listeners.forEach((listener) => listener())
const setEntry = (name, patch) => {
  entries = {
    ...entries,
    [name]: { ...(entries[name] ?? EMPTY), ...patch },
  }
  emit()
}

subscribeToActiveFirm((next) => {
  firmId = next ?? null
  entries = {}
  inflight.clear()
  emit()
})

export function subscribeResources(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getResourceEntry(name) {
  return entries[name] ?? EMPTY
}

export function getResourceItems(name) {
  return getResourceEntry(name).items
}

export function getResourceItem(name, id) {
  return getResourceItems(name).find((record) => record.id === id) ?? null
}

export function getResourceFirmId() {
  return firmId
}

export function loadResource(name, { force = false } = {}) {
  const definition = RESOURCE_DEFS[name]
  const forFirm = firmId
  if (!definition || !forFirm) return Promise.resolve([])
  if (!force && inflight.has(name)) return inflight.get(name)

  const current = getResourceEntry(name)
  setEntry(name, {
    status: current.items.length ? 'refreshing' : 'loading',
    error: null,
  })

  const promise = listAll(forFirm, definition.path, definition.params, {
    normalize: definition.normalize,
  })
    .then((items) => {
      const scopedItems = items.map((item) => ({ ...item, firmId: item.firmId ?? forFirm }))
      if (forFirm === firmId) setEntry(name, { status: 'ready', items: scopedItems, error: null })
      return scopedItems
    })
    .catch((error) => {
      if (forFirm === firmId) setEntry(name, { status: 'error', error })
      throw error
    })
    .finally(() => {
      if (inflight.get(name) === promise) inflight.delete(name)
    })

  inflight.set(name, promise)
  return promise
}

export function invalidateResources(...names) {
  names.forEach((name) => {
    if (entries[name]) setEntry(name, { status: 'idle' })
  })
}

export function upsertResourceItem(name, record, forFirmId = firmId) {
  if (!record || forFirmId !== firmId) return
  const items = getResourceItems(name)
  const scopedRecord = { ...record, firmId: record.firmId ?? forFirmId }
  const exists = items.some((item) => item.id === scopedRecord.id)
  setEntry(name, {
    status: 'ready',
    items: exists
      ? items.map((item) => (item.id === scopedRecord.id ? scopedRecord : item))
      : [scopedRecord, ...items],
  })
}

export function removeResourceItem(name, id, forFirmId = firmId) {
  if (forFirmId !== firmId) return
  setEntry(name, {
    status: 'ready',
    items: getResourceItems(name).filter((item) => item.id !== id),
  })
}
