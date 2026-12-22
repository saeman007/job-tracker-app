<script setup>
import StatusBadge from './StatusBadge.vue'
import { STATUS_OPTIONS, formatShortDate, getFollowUpState, safeHttpUrl } from '../utils/jobs'

defineProps({
  jobs: {
    type: Array,
    required: true,
  },
  pendingIds: {
    type: Object,
    default: () => ({}),
  },
})

const emit = defineEmits(['edit', 'delete', 'status-change'])

function isTemp(job) {
  return String(job.id || '').startsWith('temp-')
}
</script>

<template>
  <div
    class="hidden overflow-hidden rounded-xl border border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900/70"
  >
    <div class="overflow-x-auto">
      <table class="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
        <thead class="bg-slate-50/80 dark:bg-slate-950/60">
          <tr>
            <th scope="col" class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Company / Role
            </th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Status
            </th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Source
            </th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Applied
            </th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Follow-up
            </th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Salary
            </th>
            <th scope="col" class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Actions
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
          <tr
            v-for="job in jobs"
            :key="job.id"
            :class="[
              'transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40',
              getFollowUpState(job.follow_up_date) === 'overdue'
                ? 'bg-rose-50/35 dark:bg-rose-950/15'
                : getFollowUpState(job.follow_up_date) === 'today'
                  ? 'bg-amber-50/40 dark:bg-amber-950/15'
                  : '',
              pendingIds[job.id] ? 'opacity-70' : '',
            ]"
          >
            <!-- Company & Role -->
            <td class="px-4 py-3.5 align-top">
              <div class="flex items-start gap-2">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="truncate font-semibold text-slate-900 dark:text-slate-100">
                      {{ job.company }}
                    </span>
                    <a
                      v-if="safeHttpUrl(job.job_link)"
                      :href="safeHttpUrl(job.job_link)"
                      target="_blank"
                      rel="noopener noreferrer"
                      :aria-label="`Open job posting for ${job.company} ${job.role}`"
                      title="Open job posting"
                      class="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
                    >
                      <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path
                          fill-rule="evenodd"
                          d="M4.25 5.5a.75.75 0 00-.75.75v8.5c0 .414.336.75.75.75h8.5a.75.75 0 00.75-.75v-4a.75.75 0 011.5 0v4A2.25 2.25 0 0112.75 17h-8.5A2.25 2.25 0 012 14.75v-8.5A2.25 2.25 0 014.25 4h5a.75.75 0 010 1.5h-5z"
                          clip-rule="evenodd"
                        />
                        <path
                          fill-rule="evenodd"
                          d="M6.194 12.753a.75.75 0 001.06.053L16.5 4.44v2.81a.75.75 0 001.5 0v-4.5a.75.75 0 00-.75-.75h-4.5a.75.75 0 000 1.5h2.553l-9.056 8.194a.75.75 0 00-.053 1.06z"
                          clip-rule="evenodd"
                        />
                      </svg>
                    </a>
                    <span
                      v-if="pendingIds[job.id]"
                      class="text-[11px] font-medium text-indigo-600 dark:text-indigo-400"
                    >
                      Syncing...
                    </span>
                  </div>
                  <div class="mt-0.5 text-slate-600 dark:text-slate-300">
                    {{ job.role }}
                  </div>
                  <div v-if="job.location" class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {{ job.location }}
                  </div>
                </div>
              </div>
            </td>

            <!-- Inline Quick Status Select overlaid on StatusBadge -->
            <td class="px-4 py-3.5 align-top whitespace-nowrap">
              <div class="relative inline-flex items-center rounded-full focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-1 dark:focus-within:ring-offset-slate-900">
                <StatusBadge :status="job.status" interactive />
                <select
                  :value="job.status"
                  :disabled="pendingIds[job.id] || isTemp(job)"
                  :aria-label="`Change status for ${job.company} ${job.role}`"
                  class="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                  @change="emit('status-change', { id: job.id, status: $event.target.value })"
                >
                  <option
                    v-for="status in STATUS_OPTIONS"
                    :key="status"
                    :value="status"
                    class="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {{ status }}
                  </option>
                </select>
              </div>
            </td>

            <!-- Source -->
            <td class="px-4 py-3.5 align-top text-slate-600 whitespace-nowrap dark:text-slate-300">
              {{ job.source || '—' }}
            </td>

            <!-- Applied Date -->
            <td class="px-4 py-3.5 align-top text-slate-600 whitespace-nowrap tabular-nums dark:text-slate-300">
              {{ formatShortDate(job.applied_date) }}
            </td>

            <!-- Follow-up Date -->
            <td class="px-4 py-3.5 align-top whitespace-nowrap">
              <div v-if="job.follow_up_date" class="flex flex-col items-start gap-1">
                <span class="text-slate-600 tabular-nums dark:text-slate-300">
                  {{ formatShortDate(job.follow_up_date) }}
                </span>
                <span
                  v-if="getFollowUpState(job.follow_up_date) === 'overdue'"
                  class="inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                >
                  Overdue
                </span>
                <span
                  v-else-if="getFollowUpState(job.follow_up_date) === 'today'"
                  class="inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                >
                  Due today
                </span>
              </div>
              <span v-else class="text-slate-400">—</span>
            </td>

            <!-- Salary -->
            <td class="px-4 py-3.5 align-top text-slate-600 whitespace-nowrap tabular-nums dark:text-slate-300">
              {{ job.salary || '—' }}
            </td>

            <!-- Actions -->
            <td class="px-4 py-3.5 align-top text-right whitespace-nowrap">
              <div class="inline-flex items-center gap-1">
                <button
                  type="button"
                  :disabled="isTemp(job)"
                  :aria-label="`Edit ${job.company} ${job.role}`"
                  class="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  title="Edit"
                  @click="emit('edit', job)"
                >
                  <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path
                      d="M5.433 13.917l1.262-3.155A4 4 0 017.58 9.42l6.92-6.918a2.121 2.121 0 013 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 01-.65-.65z"
                    />
                    <path
                      d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0010 3H4.75A2.75 2.75 0 002 5.75v9.5A2.75 2.75 0 004.75 18h9.5A2.75 2.75 0 0017 15.25V10a.75.75 0 00-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5z"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  :disabled="isTemp(job)"
                  :aria-label="`Delete ${job.company} ${job.role}`"
                  class="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                  title="Delete"
                  @click="emit('delete', job)"
                >
                  <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path
                      fill-rule="evenodd"
                      d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
                      clip-rule="evenodd"
                    />
                  </svg>
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
