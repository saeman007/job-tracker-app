import { defineStore } from 'pinia'

const SESSION_KEY = 'job-tracker-auth'
const MAX_TIMEOUT_MS = 2147483647
// Treat tokens within 10s of expiry as expired to avoid mid-flight 401s.
const EXPIRY_BUFFER_MS = 10000

let expiryTimer = null
let visibilityHandlerAttached = false

/**
 * Decodes a JWT payload purely for UI display and expiry scheduling.
 * Authorization is ALWAYS enforced server-side via Google's tokeninfo endpoint.
 */
function decodeJwtPayload(token) {
  const parts = String(token || '').split('.')
  if (parts.length !== 3) return null

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    const json = new TextDecoder().decode(bytes)
    const payload = JSON.parse(json)
    return payload && typeof payload === 'object' ? payload : null
  } catch {
    return null
  }
}

function clearExpiryTimer() {
  if (expiryTimer !== null) {
    clearTimeout(expiryTimer)
    expiryTimer = null
  }
}

function readStoredSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed.idToken !== 'string' || typeof parsed.expiresAt !== 'number') {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function writeStoredSession(session) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    // Ignore storage errors (private mode / blocked storage).
  }
}

function clearStoredSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // Ignore storage errors.
  }
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    idToken: null,
    user: null, // { email, name, picture }
    expiresAt: 0, // epoch ms
    authError: null,
    initialized: false,
  }),

  getters: {
    isAuthenticated(state) {
      return Boolean(state.idToken && state.expiresAt > Date.now() + EXPIRY_BUFFER_MS)
    },
  },

  actions: {
    armExpiryTimer() {
      clearExpiryTimer()
      if (!this.expiresAt) return

      const remaining = this.expiresAt - Date.now() - EXPIRY_BUFFER_MS
      if (remaining <= 0) {
        this.logout('Your session has expired. Please sign in again.')
        return
      }

      expiryTimer = setTimeout(
        () => {
          this.logout('Your session has expired. Please sign in again.')
        },
        Math.min(remaining, MAX_TIMEOUT_MS)
      )
    },

    attachVisibilityWatcher() {
      if (visibilityHandlerAttached || typeof document === 'undefined') return
      visibilityHandlerAttached = true

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.idToken) {
          if (this.expiresAt <= Date.now() + EXPIRY_BUFFER_MS) {
            this.logout('Your session has expired. Please sign in again.')
          } else {
            this.armExpiryTimer()
          }
        }
      })
    },

    init() {
      if (this.initialized) return
      this.initialized = true
      this.attachVisibilityWatcher()

      const stored = readStoredSession()
      if (!stored) return

      const payload = decodeJwtPayload(stored.idToken)
      const expMs = payload && Number.isFinite(Number(payload.exp)) ? Number(payload.exp) * 1000 : 0
      if (!payload || expMs <= Date.now() + EXPIRY_BUFFER_MS) {
        clearStoredSession()
        return
      }

      this.idToken = stored.idToken
      this.expiresAt = expMs
      this.user = {
        email: String(payload.email || ''),
        name: String(payload.name || payload.email || 'Signed in'),
        picture: typeof payload.picture === 'string' ? payload.picture : '',
      }
      this.armExpiryTimer()
    },

    signInWithCredential(credential) {
      const payload = decodeJwtPayload(credential)
      if (!payload) {
        this.authError = 'Could not read Google sign-in token. Please try again.'
        return false
      }

      const expSeconds = Number(payload.exp)
      const expiresAt = Number.isFinite(expSeconds) ? expSeconds * 1000 : 0
      if (expiresAt <= Date.now() + EXPIRY_BUFFER_MS) {
        this.authError = 'Received an expired Google token. Check your device clock and try again.'
        return false
      }

      const user = {
        email: String(payload.email || ''),
        name: String(payload.name || payload.email || 'Signed in'),
        picture: typeof payload.picture === 'string' ? payload.picture : '',
      }

      this.idToken = credential
      this.user = user
      this.expiresAt = expiresAt
      this.authError = null

      writeStoredSession({ idToken: credential, expiresAt })
      this.armExpiryTimer()
      return true
    },

    ensureValidToken() {
      if (!this.idToken) {
        return null
      }
      if (this.expiresAt <= Date.now() + EXPIRY_BUFFER_MS) {
        this.logout('Your session has expired. Please sign in again.')
        return null
      }
      return this.idToken
    },

    logout(reason = null) {
      clearExpiryTimer()
      clearStoredSession()

      this.idToken = null
      this.user = null
      this.expiresAt = 0
      this.authError = typeof reason === 'string' && reason ? reason : null

      try {
        window.google?.accounts?.id?.disableAutoSelect()
      } catch {
        // Ignore if Google Identity Services script isn't loaded.
      }
    },
  },
})
