import { useAuthStore } from '../stores/authStore'

const REQUEST_TIMEOUT_MS = 20000

function getApiUrl() {
  const url = String(import.meta.env.VITE_API_URL || '').trim()
  if (!url) {
    throw new Error('Missing API configuration. Set VITE_API_URL in your .env file.')
  }
  return url
}

function createTaggedError(message, code = null) {
  const err = new Error(message)
  if (code) err.code = code
  return err
}

function getValidIdToken() {
  const auth = useAuthStore()
  const token = auth.ensureValidToken()
  if (!token) {
    throw createTaggedError('Your session has expired. Please sign in again.', 'UNAUTHORIZED')
  }
  return token
}

async function postAction(action, bodyFields = {}) {
  const url = getApiUrl()
  const token = getValidIdToken()

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  let response
  try {
    // Send JSON as text/plain to avoid CORS preflight (OPTIONS) requests with Apps Script.
    // Sending "list" via POST also keeps the Google ID token out of URL query logs.
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      signal: controller.signal,
      body: JSON.stringify({
        action,
        token,
        ...bodyFields,
      }),
    })
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('Request timed out. The Google Sheet backend took too long to respond.')
    }
    throw new Error('Network error. Check your internet connection and VITE_API_URL.')
  } finally {
    clearTimeout(timer)
  }

  const text = await response.text()
  if (!text || !text.trim()) {
    throw new Error(`Received an empty response from the server (HTTP ${response.status}).`)
  }

  let payload
  try {
    payload = JSON.parse(text)
  } catch {
    throw new Error(
      'Server returned a non-JSON response. Verify your Apps Script Web App URL and set Access to "Anyone".'
    )
  }

  if (!response.ok) {
    throw createTaggedError(
      payload?.error || `Request failed with status ${response.status}.`,
      payload?.code || null
    )
  }

  if (!payload || typeof payload.success !== 'boolean') {
    throw new Error('Unexpected response format from the server.')
  }

  if (!payload.success) {
    const errorMsg = payload.error || 'The server rejected the request.'
    if (payload.code === 'UNAUTHORIZED' || /^unauthorized/i.test(errorMsg)) {
      const auth = useAuthStore()
      auth.logout(errorMsg)
      throw createTaggedError(errorMsg, 'UNAUTHORIZED')
    }
    throw createTaggedError(errorMsg, payload.code || null)
  }

  return payload.data
}

export async function list() {
  const data = await postAction('list')
  return Array.isArray(data) ? data : []
}

export async function create(jobData) {
  return postAction('create', { data: jobData })
}

export async function update(id, updates) {
  return postAction('update', { id, data: updates })
}

export async function remove(id) {
  return postAction('delete', { id })
}
