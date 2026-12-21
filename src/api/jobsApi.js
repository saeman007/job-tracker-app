const REQUEST_TIMEOUT_MS = 20000

function getConfig() {
  const url = String(import.meta.env.VITE_API_URL || '').trim()
  const token = String(import.meta.env.VITE_API_TOKEN || '').trim()

  if (!url || !token) {
    throw new Error(
      'Missing API configuration. Set VITE_API_URL and VITE_API_TOKEN in your .env file.'
    )
  }

  return { url, token }
}

async function request(url, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  let response
  try {
    response = await fetch(url, {
      ...options,
      redirect: 'follow',
      signal: controller.signal,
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
    throw new Error(payload?.error || `Request failed with status ${response.status}.`)
  }

  if (!payload || typeof payload.success !== 'boolean') {
    throw new Error('Unexpected response format from the server.')
  }

  if (!payload.success) {
    throw new Error(payload.error || 'The server rejected the request.')
  }

  return payload.data
}

export async function list() {
  const { url, token } = getConfig()
  const separator = url.includes('?') ? '&' : '?'
  const endpoint = `${url}${separator}action=list&token=${encodeURIComponent(token)}`
  const data = await request(endpoint, { method: 'GET' })
  return Array.isArray(data) ? data : []
}

export async function create(jobData) {
  const { url, token } = getConfig()
  // Use text/plain to avoid CORS preflight (OPTIONS) requests with Apps Script.
  return request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'create',
      token,
      data: jobData,
    }),
  })
}

export async function update(id, updates) {
  const { url, token } = getConfig()
  return request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'update',
      token,
      id,
      data: updates,
    }),
  })
}

export async function remove(id) {
  const { url, token } = getConfig()
  return request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'delete',
      token,
      id,
    }),
  })
}
