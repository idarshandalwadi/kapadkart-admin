import { API_BASE_URL } from '@/config/api'
import { getTenantSlug, TENANT_HEADER } from '@/shared/tenant/tenant'
import { clearToken, getToken } from './token'
const INTERNAL_ERROR_PATTERN =
  /prisma\.|invocation:|does not exist in the current database|ECONNREFUSED|syntax error at or near|violates foreign key|violates unique constraint/i

function sanitizeClientErrorMessage(status, rawMessage, code) {
  if (code === 'DATABASE_SCHEMA_ERROR' || code === 'DATABASE_UNAVAILABLE' || status === 503) {
    return 'Service is temporarily unavailable. Please try again in a moment or contact support.'
  }
  const msg = String(rawMessage || '').trim()
  if (!msg || status >= 500 || INTERNAL_ERROR_PATTERN.test(msg)) {
    return 'Something went wrong on our server. Please try again later.'
  }
  return msg
}

export async function parseResponse(res) {
  let json
  try {
    json = await res.json()
  } catch {
    json = {}
  }

  const isFailed = !res.ok || json.success === false || json.status === 'error'

  if (isFailed) {
    const code =
      json.code ||
      json.error?.code ||
      (res.status === 409
        ? 'CONFLICT'
        : res.status === 404
          ? 'NOT_FOUND'
          : res.status === 403
            ? 'FORBIDDEN'
            : res.status === 400
              ? 'BAD_REQUEST'
              : res.status >= 500
                ? 'SERVER_ERROR'
                : 'API_ERROR')
    const rawMessage = json.message || `Request failed (${res.status})`
    const safeMessage = sanitizeClientErrorMessage(res.status, rawMessage, code)
    if (import.meta.env.DEV && safeMessage !== rawMessage) {
      console.error('[API Error]', { status: res.status, code, rawMessage })
    }
    const error = new Error(safeMessage)
    error.status = res.status
    error.code = code
    error.fieldErrors = res.status < 500 ? (json.fieldErrors || json.error?.fieldErrors || null) : null
    error.details = res.status < 500 ? (json.details || json.error?.details || null) : null
    error.data = json.data
    error.raw = json
    throw error
  }
  return json
}

export async function apiFetch(path, options = {}, { auth = 'auto', tenant = true } = {}) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  const headers = {
    ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    'X-Requested-With': 'XMLHttpRequest',
    ...options.headers,
  }

  if (tenant) {
    headers[TENANT_HEADER] = getTenantSlug()
  }

  // Backward-compatible bearer token injection if legacy token is in storage
  const token = getToken()
  const sendAuth = auth === true || (auth === 'auto' && Boolean(token))
  if (sendAuth && token) {
    headers.Authorization = `Bearer ${token}`
  }

  let res
  try {
    const timeoutSignal =
      !options.signal && typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(15000)
        : undefined

    res = await fetch(`${API_BASE_URL}${path}`, {
      credentials: 'include',
      ...options,
      signal: options.signal || timeoutSignal,
      headers,
    })
  } catch (err) {
    if (err.name === 'TimeoutError' || (err.name === 'AbortError' && !options.signal)) {
      const timeoutErr = new Error('Request timed out. Please check your network connection and try again.')
      timeoutErr.status = 504
      timeoutErr.code = 'TIMEOUT'
      throw timeoutErr
    }
    if (err.name === 'TypeError' || err.message?.toLowerCase().includes('fetch')) {
      const connErr = new Error('Network error. Unable to connect to KapadKart server. Please check your internet connection.')
      connErr.status = 503
      connErr.code = 'NETWORK_ERROR'
      connErr.cause = err
      throw connErr
    }
    throw err
  }

  if (res.status === 401) {
    clearToken()
  }

  return parseResponse(res)
}

export async function authFetch(path, options = {}) {
  return apiFetch(path, options, { auth: true })
}

