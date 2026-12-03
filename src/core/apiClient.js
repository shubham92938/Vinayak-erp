import axios from 'axios'

const configuredApiUrl = String(import.meta.env.VITE_API_URL ?? '').trim()
// Development keeps the local backend convenience default. In production we
// never point a deployed build at localhost: use the configured Render/API
// origin, or same-origin /api/v1 when the hosting layer proxies the backend.
const sameOrigin = typeof window !== 'undefined' ? window.location.origin : ''
const apiOrigin = (configuredApiUrl || (import.meta.env.PROD ? sameOrigin : 'http://localhost:5000')).replace(/\/+$/, '')
const apiBaseUrl = apiOrigin.endsWith('/api/v1') ? apiOrigin : `${apiOrigin}/api/v1`

let accessToken = null
let refreshPromise = null
let authFailureHandler = null

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
  },
})

function isFormData(value) {
  return typeof FormData !== 'undefined' && value instanceof FormData
}

function createIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `vinayak-${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
}

function getRequestPath(config) {
  const value = String(config?.url ?? '')
  try {
    return new URL(value, config?.baseURL ?? apiBaseUrl).pathname
  } catch {
    return value
  }
}

function isFirmScopedPath(path) {
  return /(?:^|\/)firms\/[^/]+(?:\/|$)/.test(path)
}

function isAuthRefreshRequest(config) {
  return getRequestPath(config).endsWith('/auth/refresh')
}

function shouldSkipAuthRetry(config) {
  const path = getRequestPath(config)
  return Boolean(
    config?.__skipAuthRefresh
      || isAuthRefreshRequest(config)
      || /\/auth\/(?:login|register|logout|forgot-password|reset-password)$/.test(path),
  )
}

function setHeader(headers, name, value) {
  if (!headers) return
  if (typeof headers.set === 'function') {
    headers.set(name, value)
    return
  }
  headers[name] = value
}

function deleteHeader(headers, name) {
  if (!headers) return
  if (typeof headers.delete === 'function') {
    headers.delete(name)
    return
  }
  delete headers[name]
  delete headers[name.toLowerCase()]
}

function getResponsePayload(response) {
  return response?.data && typeof response.data === 'object' ? response.data : null
}

function createApiError(message, { code = 'API_ERROR', status = null, details = [] } = {}) {
  const error = new Error(message || 'Request failed')
  error.name = 'ApiError'
  error.code = code
  error.status = status
  error.details = details ?? []
  error.isApiError = true
  return error
}

export function normalizeApiError(cause) {
  if (cause?.isApiError) return cause

  const status = cause?.response?.status ?? null
  const payload = getResponsePayload(cause?.response)
  const apiError = payload?.error

  if (apiError) {
    return createApiError(apiError.message, {
      code: apiError.code ?? 'API_ERROR',
      status,
      details: apiError.details ?? [],
    })
  }

  if (cause?.request && !cause?.response) {
    return createApiError('Cannot reach the server. Is the backend running?', {
      code: 'NETWORK_ERROR',
      status: null,
      details: [],
    })
  }

  if (cause?.message) {
    return createApiError(cause.message, {
      code: cause.code ?? 'API_ERROR',
      status,
      details: cause.details ?? [],
    })
  }

  return createApiError('Request failed', { status })
}

function rejectUnsuccessfulEnvelope(response) {
  const payload = getResponsePayload(response)
  if (payload?.success === false) {
    return Promise.reject(
      createApiError(payload.error?.message, {
        code: payload.error?.code,
        status: response.status,
        details: payload.error?.details,
      }),
    )
  }
  return response
}

apiClient.interceptors.request.use((config) => {
  config.withCredentials = true
  config.headers = config.headers ?? {}

  if (accessToken) setHeader(config.headers, 'Authorization', `Bearer ${accessToken}`)

  const path = getRequestPath(config)
  if (String(config.method ?? 'get').toLowerCase() === 'post' && isFirmScopedPath(path)) {
    const existingKey = config.headers.get?.('Idempotency-Key') ?? config.headers['Idempotency-Key']
    if (!existingKey) setHeader(config.headers, 'Idempotency-Key', createIdempotencyKey())
  }

  // Axios adds the multipart boundary when Content-Type is omitted. Setting it
  // here would prevent browser uploads from receiving the correct boundary.
  if (isFormData(config.data)) deleteHeader(config.headers, 'Content-Type')

  return config
})

apiClient.interceptors.response.use(
  (response) => rejectUnsuccessfulEnvelope(response),
  async (cause) => {
    const originalRequest = cause?.config
    if (
      cause?.response?.status === 401
      && originalRequest
      && !originalRequest.__authRetry
      && !shouldSkipAuthRetry(originalRequest)
    ) {
      try {
        await refreshAccessToken()
        originalRequest.__authRetry = true
        if (accessToken) {
          originalRequest.headers = originalRequest.headers ?? {}
          setHeader(originalRequest.headers, 'Authorization', `Bearer ${accessToken}`)
        }
        return apiClient(originalRequest)
      } catch (refreshCause) {
        throw normalizeApiError(refreshCause)
      }
    }

    throw normalizeApiError(cause)
  },
)

export function getAccessToken() {
  return accessToken
}

export function setAccessToken(token) {
  accessToken = token || null
}

export function clearAccessToken() {
  accessToken = null
}

export function setAuthFailureHandler(handler) {
  authFailureHandler = typeof handler === 'function' ? handler : null
  return () => {
    if (authFailureHandler === handler) authFailureHandler = null
  }
}

function notifyAuthFailure() {
  clearAccessToken()
  try {
    authFailureHandler?.()
  } catch {
    // Session cleanup must not hide the original authentication error.
  }
}

export async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise

  refreshPromise = axios
    .post(
      `${apiBaseUrl}/auth/refresh`,
      null,
      {
        withCredentials: true,
        headers: {
          Accept: 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        __skipAuthRefresh: true,
      },
    )
    .then((response) => {
      const payload = getResponsePayload(response)
      if (payload?.success === false) {
        throw createApiError(payload.error?.message, {
          code: payload.error?.code,
          status: response.status,
          details: payload.error?.details,
        })
      }
      const session = payload?.data ?? payload
      if (!session?.accessToken) {
        throw createApiError('The server did not return an access token.', {
          code: 'INVALID_AUTH_RESPONSE',
          status: response.status,
        })
      }
      setAccessToken(session.accessToken)
      return session
    })
    .catch((cause) => {
      const normalized = normalizeApiError(cause)
      notifyAuthFailure()
      throw normalized
    })
    .finally(() => {
      refreshPromise = null
    })

  return refreshPromise
}

async function request(method, path, data, config = {}) {
  try {
    const response = await apiClient.request({
      ...config,
      method,
      url: path,
      ...(method === 'get' || method === 'delete' ? {} : { data }),
    })
    const payload = getResponsePayload(response)
    return {
      data: payload?.data ?? response.data,
      meta: payload?.meta ?? (payload?.requestId ? { requestId: payload.requestId } : null),
    }
  } catch (cause) {
    throw normalizeApiError(cause)
  }
}

export function apiGet(path, config = {}) {
  return request('get', path, undefined, config)
}

export function apiPost(path, data, config = {}) {
  return request('post', path, data, config)
}

export function apiPatch(path, data, config = {}) {
  return request('patch', path, data, config)
}

export function apiDelete(path, config = {}) {
  return request('delete', path, undefined, config)
}

export function apiUpload(path, formData, config = {}) {
  return apiPost(path, formData, config)
}

export function apiDownload(path, config = {}) {
  return request('get', path, undefined, {
    ...config,
    responseType: 'blob',
    headers: {
      Accept: 'text/csv, application/csv, application/octet-stream',
      ...(config.headers ?? {}),
    },
  })
}

export const API_BASE_URL = apiBaseUrl
