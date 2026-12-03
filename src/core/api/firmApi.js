import {
  apiDelete,
  apiDownload,
  apiGet,
  apiPatch,
  apiPost,
  apiUpload,
} from '../apiClient'

const enc = encodeURIComponent

export function firmPath(firmId, ...segments) {
  if (!firmId) {
    throw Object.assign(new Error('Select a firm first.'), { code: 'FIRM_REQUIRED' })
  }
  const rest = segments
    .filter((segment) => segment !== undefined && segment !== null && segment !== '')
    .map((segment) => String(segment).split('/').map(enc).join('/'))
  return `/firms/${enc(firmId)}${rest.length ? `/${rest.join('/')}` : ''}`
}

export function toQuery(params = {}) {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === 'all') return
    search.set(key, String(value))
  })
  const text = search.toString()
  return text ? `?${text}` : ''
}

const LIST_KEYS = [
  'items',
  'rows',
  'records',
  'results',
  'data',
  'products',
  'categories',
  'customers',
  'vendors',
  'accounts',
  'priceLists',
  'sales',
  'purchases',
  'orders',
  'transactions',
  'expenses',
  'payments',
  'notifications',
  'movements',
]

function listItems(value) {
  if (Array.isArray(value)) return value
  if (!value || typeof value !== 'object') return []
  for (const key of LIST_KEYS) {
    const nested = value[key]
    if (Array.isArray(nested)) return nested
    if (key === 'data' && nested && typeof nested === 'object') {
      const rows = listItems(nested)
      if (rows.length > 0 || Object.prototype.hasOwnProperty.call(nested, 'items')) return rows
    }
  }
  return []
}

export async function listPage(firmId, resource, params = {}) {
  const result = await apiGet(`${firmPath(firmId, resource)}${toQuery(params)}`)
  const items = listItems(result.data)
  const dataMeta = result.data?.meta ?? result.data?.pagination ?? result.data?.data?.meta
  return {
    items,
    meta: result.meta ?? dataMeta ?? {
      page: Number(params.page ?? 1),
      pageSize: items.length,
      total: items.length,
      totalPages: 1,
    },
  }
}

export async function listAll(firmId, resource, params = {}, { normalize = (row) => row } = {}) {
  const rows = []
  const requestedPageSize = Number(params.pageSize ?? 200) || 200
  let page = 1
  for (;;) {
    const { items, meta } = await listPage(firmId, resource, {
      ...params,
      page,
      pageSize: requestedPageSize,
    })
    rows.push(...items)

    const pagination = meta?.pagination ?? meta ?? {}
    const totalPages = Number(pagination.totalPages ?? pagination.pages)
    const total = Number(pagination.total ?? pagination.count)
    const pageSize = Number(pagination.pageSize ?? pagination.limit ?? requestedPageSize) || requestedPageSize
    const inferredTotalPages = Number.isFinite(total) && total >= 0
      ? Math.max(1, Math.ceil(total / pageSize))
      : null
    const lastPage = Number.isFinite(totalPages) && totalPages > 0
      ? totalPages
      : inferredTotalPages

    if (
      items.length === 0
      || (lastPage !== null && page >= lastPage)
      || (lastPage === null && items.length < requestedPageSize)
    ) break
    page += 1
  }
  return rows.map(normalize)
}

export async function getOne(firmId, resource, id, normalize = (row) => row) {
  const result = await apiGet(firmPath(firmId, resource, id))
  return normalize(result.data)
}

export async function createOne(firmId, resource, body, normalize = (row) => row) {
  const result = await apiPost(firmPath(firmId, resource), body)
  return normalize(result.data)
}

export async function updateOne(firmId, resource, id, body, normalize = (row) => row) {
  const result = await apiPatch(firmPath(firmId, resource, id), body)
  return normalize(result.data)
}

export async function deleteOne(firmId, resource, id) {
  await apiDelete(firmPath(firmId, resource, id))
  return id
}

export async function postAction(firmId, path, body = null, normalize = (row) => row) {
  const result = await apiPost(firmPath(firmId, path), body)
  return normalize(result.data)
}

export function getPath(firmId, path, params = {}) {
  return apiGet(`${firmPath(firmId, path)}${toQuery(params)}`)
}

export async function uploadFile(firmId, path, file, field = 'file') {
  const form = new FormData()
  form.append(field, file)
  const result = await apiUpload(firmPath(firmId, path), form)
  return result.data
}

export async function downloadCsv(firmId, path, params = {}, filename = 'export.csv') {
  const result = await apiDownload(`${firmPath(firmId, path)}${toQuery(params)}`)
  const blob = result.data instanceof Blob ? result.data : new Blob([result.data], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return filename
}

const FRIENDLY = {
  NETWORK_ERROR: 'Cannot reach the server. Check that the backend is running.',
  FIRM_ACCESS_DENIED: 'You do not have access to this firm.',
  FORBIDDEN: 'You do not have permission to do this.',
  NOT_FOUND: 'The requested record was not found.',
  DUPLICATE_RESOURCE: 'A record with these details already exists.',
  INSUFFICIENT_STOCK: 'Not enough stock for this quantity.',
  INSUFFICIENT_FUNDS: 'The selected account does not have enough balance.',
  PAYMENT_EXCEEDS_DUE: 'The amount is more than the due amount.',
  INVALID_STATUS_TRANSITION: 'This action is not allowed in the current status.',
}

export function errorMessage(error, fallback = 'Something went wrong.') {
  if (!error) return fallback
  const detail = Array.isArray(error.details) && error.details.length
    ? error.details.map((item) => (
      item.field ? `${item.field}: ${item.message}` : item.message
    )).join(', ')
    : ''
  if (error.code === 'VALIDATION_ERROR' && detail) return detail
  return error.message || FRIENDLY[error.code] || fallback
}
