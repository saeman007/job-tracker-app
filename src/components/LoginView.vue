<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useAuthStore } from '../stores/authStore'

const props = defineProps({
  isDark: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['signed-in', 'toggle-theme'])

const authStore = useAuthStore()
const buttonContainerRef = ref(null)
const loadingScript = ref(true)
const scriptError = ref(null)

let pollTimer = null
let scriptReady = false

const clientId = String(import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()

function clearPoll() {
  if (pollTimer !== null) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function handleCredentialResponse(response) {
  if (!response || !response.credential) {
    authStore.authError = 'Google sign-in did not return a credential.'
    return
  }
  const ok = authStore.signInWithCredential(response.credential)
  if (ok) {
    emit('signed-in')
  }
}

function renderGoogleButton() {
  if (!scriptReady || !buttonContainerRef.value || !window.google?.accounts?.id) {
    return
  }

  buttonContainerRef.value.innerHTML = ''
  window.google.accounts.id.initialize({
    client_id: clientId,
    callback: handleCredentialResponse,
    auto_select: false,
    cancel_on_tap_outside: true,
    ux_mode: 'popup',
  })
  window.google.accounts.id.renderButton(buttonContainerRef.value, {
    type: 'standard',
    theme: props.isDark ? 'filled_black' : 'outline',
    size: 'large',
    text: 'signin_with',
    shape: 'rectangular',
    width: 280,
  })
}

function waitForGoogleScript() {
  if (!clientId) {
    loadingScript.value = false
    scriptError.value =
      'Missing VITE_GOOGLE_CLIENT_ID in your environment configuration. Add it to .env and restart the dev server.'
    return
  }

  if (window.google?.accounts?.id) {
    scriptReady = true
    loadingScript.value = false
    renderGoogleButton()
    return
  }

  let attempts = 0
  const maxAttempts = 50 // ~10s
  pollTimer = setInterval(() => {
    attempts += 1
    if (window.google?.accounts?.id) {
      clearPoll()
      scriptReady = true
      loadingScript.value = false
      renderGoogleButton()
    } else if (attempts >= maxAttempts) {
      clearPoll()
      loadingScript.value = false
      scriptError.value =
        'Unable to load Google Sign-In. Check your network connection or disable blockers for accounts.google.com.'
    }
  }, 200)
}

watch(
  () => props.isDark,
  () => {
    renderGoogleButton()
  }
)

onMounted(() => {
  waitForGoogleScript()
})

onUnmounted(() => {
  clearPoll()
})
</script>

<template>
  <div class="relative flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
    <!-- Theme toggle -->
    <button
      type="button"
      :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
      :title="isDark ? 'Light mode' : 'Dark mode'"
      class="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      @click="emit('toggle-theme')"
    >
      <svg v-if="isDark" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path
          d="M10 2a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 2zM10 15a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 15zM10 7a3 3 0 100 6 3 3 0 000-6zM15.657 5.404a.75.75 0 10-1.06-1.06l-1.061 1.06a.75.75 0 001.06 1.06l1.06-1.06zM6.464 14.596a.75.75 0 10-1.06-1.06l-1.06 1.06a.75.75 0 001.06 1.06l1.06-1.06zM18 10a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 0118 10zM5 10a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 015 10zM14.596 15.657a.75.75 0 001.06-1.06l-1.06-1.061a.75.75 0 10-1.06 1.06l1.06 1.06zM5.404 6.464a.75.75 0 001.06-1.06l-1.06-1.06a.75.75 0 10-1.061 1.06l1.06 1.06z"
        />
      </svg>
      <svg v-else class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path
          fill-rule="evenodd"
          d="M7.455 2.004a.75.75 0 01.26.77 7 7 0 009.958 7.967.75.75 0 011.067.853A8.5 8.5 0 116.647 1.921a.75.75 0 01.808.083z"
          clip-rule="evenodd"
        />
      </svg>
    </button>

    <div class="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-col items-center text-center">
        <div
          class="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs"
          aria-hidden="true"
        >
          <svg class="h-5.5 w-5.5" viewBox="0 0 20 20" fill="currentColor">
            <path
              fill-rule="evenodd"
              d="M6 3.75A2.75 2.75 0 018.75 1h2.5A2.75 2.75 0 0114 3.75v.443c.57.055 1.14.122 1.706.2C17.053 4.582 18 5.75 18 7.07v3.469c0 1.126-.694 2.191-1.83 2.54-1.952.599-4.024.921-6.17.921s-4.219-.322-6.17-.921C2.694 12.73 2 11.665 2 10.539V7.07c0-1.32.947-2.489 2.294-2.676A41.047 41.047 0 016 4.193V3.75zm6.5 0v.325a41.622 41.622 0 00-5 0V3.75c0-.69.56-1.25 1.25-1.25h2.5c.69 0 1.25.56 1.25 1.25zM10 10a1 1 0 00-1 1v.01a1 1 0 001 1h.01a1 1 0 001-1V11a1 1 0 00-1-1H10z"
              clip-rule="evenodd"
            />
            <path
              d="M3 15.055v-.684c.126.053.255.1.39.142 2.092.642 4.313.987 6.61.987 2.297 0 4.518-.345 6.61-.987.135-.041.264-.089.39-.142v.684c0 1.347-.985 2.53-2.363 2.686a41.454 41.454 0 01-9.274 0C3.985 17.585 3 16.402 3 15.055z"
            />
          </svg>
        </div>

        <h1 class="mt-4 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Job Tracker
        </h1>
        <p class="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Sign in with your authorized Google account to access your applications.
        </p>
      </div>

      <!-- Auth error / expired session notice -->
      <div
        v-if="authStore.authError"
        role="alert"
        class="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/60 dark:text-rose-200"
      >
        {{ authStore.authError }}
      </div>

      <!-- Script or config error -->
      <div
        v-if="scriptError"
        role="alert"
        class="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/60 dark:text-amber-200"
      >
        {{ scriptError }}
      </div>

      <!-- Google Identity Services button container -->
      <div class="mt-6 flex min-h-[44px] flex-col items-center justify-center">
        <div
          v-if="loadingScript && !scriptError"
          class="h-10 w-[280px] animate-pulse rounded bg-slate-200 dark:bg-slate-800"
          aria-label="Loading Google Sign-In"
        />
        <div v-show="!loadingScript && !scriptError" ref="buttonContainerRef" />
      </div>

      <p class="mt-6 text-center text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
        Access is restricted server-side to the configured owner email. Sessions expire automatically with your Google ID token.
      </p>
    </div>
  </div>
</template>
