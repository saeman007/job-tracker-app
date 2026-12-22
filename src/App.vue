<script setup>
import { ref, watch, onMounted } from 'vue'
import { useAuthStore } from './stores/authStore'
import { useJobsStore } from './stores/jobsStore'
import { exportJobsToCsv } from './utils/jobs'
import LoginView from './components/LoginView.vue'
import StatsBar from './components/StatsBar.vue'
import FilterBar from './components/FilterBar.vue'
import JobTable from './components/JobTable.vue'
import JobCard from './components/JobCard.vue'
import JobFormModal from './components/JobFormModal.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import ToastHost from './components/ToastHost.vue'

const THEME_KEY = 'job-tracker-theme'

const authStore = useAuthStore()
const store = useJobsStore()

const isDark = ref(false)
const formModalOpen = ref(false)
const editingJob = ref(null)
const formSubmitting = ref(false)

const deleteTarget = ref(null)
const deleting = ref(false)

function syncThemeState() {
  isDark.value = document.documentElement.classList.contains('dark')
}

function toggleTheme() {
  const nextDark = !isDark.value
  isDark.value = nextDark
  document.documentElement.classList.toggle('dark', nextDark)
  try {
    localStorage.setItem(THEME_KEY, nextDark ? 'dark' : 'light')
  } catch {
    // Ignore storage errors (private mode, blocked storage).
  }
}

function resetLocalUi() {
  formModalOpen.value = false
  editingJob.value = null
  formSubmitting.value = false
  deleteTarget.value = null
  deleting.value = false
}

function handleSignedIn() {
  store.fetchJobs()
}

function handleLogout() {
  resetLocalUi()
  store.reset()
  authStore.logout()
}

function openCreateModal() {
  editingJob.value = null
  formModalOpen.value = true
}

function openEditModal(job) {
  editingJob.value = job
  formModalOpen.value = true
}

function closeFormModal() {
  if (formSubmitting.value) return
  formModalOpen.value = false
  editingJob.value = null
}

async function handleFormSubmit(payload) {
  formSubmitting.value = true
  try {
    if (editingJob.value) {
      await store.updateJob(editingJob.value.id, payload)
    } else {
      await store.createJob(payload)
    }
    formModalOpen.value = false
    editingJob.value = null
  } catch {
    // Store already rolls back and shows an error toast; keep modal open so input isn't lost.
  } finally {
    formSubmitting.value = false
  }
}

async function handleStatusChange({ id, status }) {
  try {
    await store.updateStatus(id, status)
  } catch {
    // Store handles rollback and toast notification.
  }
}

function requestDelete(job) {
  deleteTarget.value = job
}

function cancelDelete() {
  if (deleting.value) return
  deleteTarget.value = null
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  try {
    await store.deleteJob(deleteTarget.value.id)
    deleteTarget.value = null
  } catch {
    // Store restores row and displays toast.
  } finally {
    deleting.value = false
  }
}

function handleExportCsv() {
  if (store.filteredJobs.length === 0) return
  exportJobsToCsv(store.filteredJobs)
  store.notify(
    `Exported ${store.filteredJobs.length} application${store.filteredJobs.length === 1 ? '' : 's'} to CSV.`,
    'success'
  )
}

watch(
  () => authStore.isAuthenticated,
  (isAuth) => {
    if (!isAuth) {
      resetLocalUi()
      store.reset()
    }
  }
)

onMounted(() => {
  syncThemeState()
  authStore.init()
  if (authStore.isAuthenticated) {
    store.fetchJobs()
  }
})
</script>

<template>
  <LoginView
    v-if="!authStore.isAuthenticated"
    :is-dark="isDark"
    @signed-in="handleSignedIn"
    @toggle-theme="toggleTheme"
  />

  <div v-else class="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
    <!-- Top Header -->
    <header class="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
      <div class="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div class="flex items-center gap-2.5">
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs"
            aria-hidden="true"
          >
            <svg class="h-4.5 w-4.5" viewBox="0 0 20 20" fill="currentColor">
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
          <div>
            <h1 class="text-base font-semibold leading-tight tracking-tight sm:text-lg">
              Job Tracker
            </h1>
            <p class="hidden text-xs text-slate-500 sm:block dark:text-slate-400">
              Personal application pipeline backed by Google Sheets
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <!-- Signed-in user chip -->
          <div
            v-if="authStore.user"
            class="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 md:flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            :title="authStore.user.email"
          >
            <img
              v-if="authStore.user.picture"
              :src="authStore.user.picture"
              :alt="authStore.user.name"
              class="h-5 w-5 rounded-full object-cover"
              referrerpolicy="no-referrer"
            />
            <span class="max-w-[160px] truncate font-medium">{{ authStore.user.email }}</span>
          </div>

          <!-- Refresh -->
          <button
            type="button"
            :disabled="store.loading"
            aria-label="Refresh applications"
            title="Refresh"
            class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            @click="store.fetchJobs()"
          >
            <svg
              :class="['h-4 w-4', store.loading ? 'animate-spin' : '']"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fill-rule="evenodd"
                d="M15.312 11.424a5.5 5.5 0 01-9.201 2.466l-.312-.311h2.433a.75.75 0 000-1.5H3.989a.75.75 0 00-.75.75v4.242a.75.75 0 001.5 0v-2.43l.31.31a7 7 0 0011.712-3.138.75.75 0 00-1.449-.39zm1.23-3.723a.75.75 0 00.219-.53V2.929a.75.75 0 00-1.5 0V5.36l-.31-.31A7 7 0 003.239 8.188a.75.75 0 101.448.389A5.5 5.5 0 0113.89 6.11l.311.31h-2.432a.75.75 0 000 1.5h4.243a.75.75 0 00.53-.219z"
                clip-rule="evenodd"
              />
            </svg>
          </button>

          <!-- Theme toggle -->
          <button
            type="button"
            :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
            :title="isDark ? 'Light mode' : 'Dark mode'"
            class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            @click="toggleTheme"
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

          <!-- Logout -->
          <button
            type="button"
            aria-label="Sign out"
            title="Sign out"
            class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            @click="handleLogout"
          >
            <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path
                fill-rule="evenodd"
                d="M3 4.25A2.25 2.25 0 015.25 2h5.5A2.25 2.25 0 0113 4.25v2a.75.75 0 01-1.5 0v-2a.75.75 0 00-.75-.75h-5.5a.75.75 0 00-.75.75v11.5c0 .414.336.75.75.75h5.5a.75.75 0 00.75-.75v-2a.75.75 0 011.5 0v2A2.25 2.25 0 0110.75 18h-5.5A2.25 2.25 0 013 15.75V4.25z"
                clip-rule="evenodd"
              />
              <path
                fill-rule="evenodd"
                d="M19 10a.75.75 0 00-.75-.75H8.704l1.048-.943a.75.75 0 10-1.004-1.114l-2.5 2.25a.75.75 0 000 1.114l2.5 2.25a.75.75 0 101.004-1.114l-1.048-.943h9.546A.75.75 0 0019 10z"
                clip-rule="evenodd"
              />
            </svg>
            <span class="hidden sm:inline">Sign out</span>
          </button>

          <!-- Add Job -->
          <button
            type="button"
            class="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-500"
            @click="openCreateModal"
          >
            <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path
                d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z"
              />
            </svg>
            <span class="hidden sm:inline">Add Job</span>
            <span class="sm:hidden">Add</span>
          </button>
        </div>
      </div>
    </header>

    <!-- Main Content -->
    <main class="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <!-- Error Banner -->
      <div
        v-if="store.error"
        role="alert"
        class="flex flex-col items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 sm:flex-row sm:items-center dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-100"
      >
        <div class="flex items-start gap-2.5">
          <svg
            class="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fill-rule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z"
              clip-rule="evenodd"
            />
          </svg>
          <div>
            <p class="font-medium">Unable to load applications</p>
            <p class="mt-0.5 text-xs text-rose-700 dark:text-rose-300">{{ store.error }}</p>
          </div>
        </div>
        <button
          type="button"
          class="shrink-0 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200 dark:hover:bg-rose-900"
          @click="store.fetchJobs()"
        >
          Retry
        </button>
      </div>

      <!-- Dashboard Stats -->
      <StatsBar
        :stats="store.stats"
        :active-status="store.statusFilter"
        @select-status="(status) => (store.statusFilter = status)"
      />

      <!-- Search, Filters, Sort, CSV Export -->
      <FilterBar
        v-model:search-query="store.searchQuery"
        v-model:status-filter="store.statusFilter"
        v-model:source-filter="store.sourceFilter"
        v-model:sort-order="store.sortOrder"
        :has-active-filters="store.hasActiveFilters"
        :filtered-count="store.filteredJobs.length"
        @clear-filters="store.clearFilters()"
        @export-csv="handleExportCsv"
      />

      <!-- Loading Skeleton -->
      <div v-if="store.loading && !store.hasLoaded" class="space-y-3" aria-busy="true" aria-label="Loading applications">
        <!-- Desktop skeleton -->
        <div class="hidden overflow-hidden rounded-xl border border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900/70">
          <div class="divide-y divide-slate-200 dark:divide-slate-800">
            <div v-for="n in 5" :key="n" class="flex items-center gap-4 px-4 py-4 animate-pulse">
              <div class="flex-1 space-y-2">
                <div class="h-4 w-40 rounded bg-slate-200 dark:bg-slate-800" />
                <div class="h-3 w-56 rounded bg-slate-100 dark:bg-slate-800/60" />
              </div>
              <div class="h-6 w-20 rounded-full bg-slate-200 dark:bg-slate-800" />
              <div class="h-4 w-20 rounded bg-slate-100 dark:bg-slate-800/60" />
              <div class="h-4 w-24 rounded bg-slate-100 dark:bg-slate-800/60" />
              <div class="h-4 w-24 rounded bg-slate-100 dark:bg-slate-800/60" />
              <div class="h-4 w-16 rounded bg-slate-100 dark:bg-slate-800/60" />
            </div>
          </div>
        </div>

        <!-- Mobile skeleton -->
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
          <div
            v-for="n in 4"
            :key="n"
            class="animate-pulse space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70"
          >
            <div class="flex items-start justify-between">
              <div class="space-y-2">
                <div class="h-4 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                <div class="h-3 w-44 rounded bg-slate-100 dark:bg-slate-800/60" />
              </div>
              <div class="h-6 w-20 rounded-full bg-slate-200 dark:bg-slate-800" />
            </div>
            <div class="grid grid-cols-2 gap-3 pt-2">
              <div class="h-3 w-20 rounded bg-slate-100 dark:bg-slate-800/60" />
              <div class="h-3 w-20 rounded bg-slate-100 dark:bg-slate-800/60" />
            </div>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div
        v-else-if="store.hasLoaded && store.filteredJobs.length === 0"
        class="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900/40"
      >
        <div class="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
          <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 00-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0112 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 01-.673-.38m0 0A2.18 2.18 0 013 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 013.413-.387m7.5 0V5.25A2.25 2.25 0 0013.5 3h-3a2.25 2.25 0 00-2.25 2.25v.894m7.5 0a48.667 48.667 0 00-7.5 0" />
          </svg>
        </div>

        <template v-if="store.hasActiveFilters">
          <h2 class="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            No matching applications
          </h2>
          <p class="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Try adjusting your search query or clearing the status and source filters.
          </p>
          <button
            type="button"
            class="mt-4 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            @click="store.clearFilters()"
          >
            Clear filters
          </button>
        </template>

        <template v-else>
          <h2 class="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            No job applications yet
          </h2>
          <p class="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Start tracking your pipeline by adding your first application.
          </p>
          <button
            type="button"
            class="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            @click="openCreateModal"
          >
            Add your first job
          </button>
        </template>
      </div>

      <!-- Data Views -->
      <template v-else-if="store.filteredJobs.length > 0">
        <JobTable
          :jobs="store.filteredJobs"
          :pending-ids="store.pendingIds"
          @edit="openEditModal"
          @delete="requestDelete"
          @status-change="handleStatusChange"
        />

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
          <JobCard
            v-for="job in store.filteredJobs"
            :key="job.id"
            :job="job"
            :pending="store.isPending(job.id)"
            @edit="openEditModal"
            @delete="requestDelete"
            @status-change="handleStatusChange"
          />
        </div>
      </template>
    </main>

    <!-- Modals & Toasts -->
    <JobFormModal
      :open="formModalOpen"
      :job="editingJob"
      :submitting="formSubmitting"
      @close="closeFormModal"
      @submit="handleFormSubmit"
    />

    <ConfirmDialog
      :open="Boolean(deleteTarget)"
      title="Delete application?"
      :message="
        deleteTarget
          ? `Remove ${deleteTarget.company} — ${deleteTarget.role} from your Google Sheet? This cannot be undone.`
          : ''
      "
      confirm-label="Delete"
      :submitting="deleting"
      @cancel="cancelDelete"
      @confirm="confirmDelete"
    />

    <ToastHost :toasts="store.toasts" @dismiss="store.dismissToast" />
  </div>
</template>
