<script setup>
import { computed } from 'vue'
import StatusBadge from './StatusBadge.vue'
import { STATUS_OPTIONS, formatShortDate, getFollowUpState, safeHttpUrl } from '../utils/jobs'

const props = defineProps({
  job: {
    type: Object,
    required: true,
  },
  pending: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['edit', 'delete', 'status-change'])

const followUpState = computed(() => getFollowUpState(props.job.follow_up_date))
const isTemp = computed(() => String(props.job.id || '').startsWith('temp-'))
</script>

<template>
  <article
    :class="[
      'rounded-xl border p-4 transition-colors',
      followUpState === 'overdue'
        ? 'border-rose-200 bg-rose-50/40 dark:border-rose-900/70 dark:bg-rose-950/20'
        : followUpState === 'today'
          ? 'border-amber-200 bg-amber-50/40 dark:border-amber-900/70 dark:bg-amber-950/20'
          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70',
      pending ? 'opacity-70' : '',
    ]"
  >
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <div class="flex items-center gap-1.5">
          <h3 class="truncate text-base font-semibold text-slate-900 dark:text-slate-100">
            {{ job.company }}
          </h3>
          <a
            v-if="safeHttpUrl(job.job_link)"
            :href="safeHttpUrl(job.job_link)"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="`Open job posting for ${job.company} ${job.role}`"
            class="rounded p-0.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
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
        </div>
        <p class="mt-0.5 text-sm text-slate-700 dark:text-slate-300">{{ job.role }}</p>
      </div>

      <div class="relative inline-flex shrink-0 items-center rounded-full focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-1 dark:focus-within:ring-offset-slate-900">
        <StatusBadge :status="job.status" interactive />
        <select
          :value="job.status"
          :disabled="pending || isTemp"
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
    </div>

    <dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
      <div v-if="job.location">
        <dt class="text-slate-500 dark:text-slate-400">Location</dt>
        <dd class="mt-0.5 font-medium text-slate-700 dark:text-slate-200">{{ job.location }}</dd>
      </div>
      <div v-if="job.source">
        <dt class="text-slate-500 dark:text-slate-400">Source</dt>
        <dd class="mt-0.5 font-medium text-slate-700 dark:text-slate-200">{{ job.source }}</dd>
      </div>
      <div>
        <dt class="text-slate-500 dark:text-slate-400">Applied</dt>
        <dd class="mt-0.5 font-medium text-slate-700 tabular-nums dark:text-slate-200">
          {{ formatShortDate(job.applied_date) }}
        </dd>
      </div>
      <div v-if="job.salary">
        <dt class="text-slate-500 dark:text-slate-400">Salary</dt>
        <dd class="mt-0.5 font-medium text-slate-700 tabular-nums dark:text-slate-200">
          {{ job.salary }}
        </dd>
      </div>
    </dl>

    <div
      v-if="job.follow_up_date"
      class="mt-3 flex flex-wrap items-center gap-2 text-xs"
    >
      <span class="text-slate-500 dark:text-slate-400">
        Follow-up:
        <span class="font-medium text-slate-700 tabular-nums dark:text-slate-200">
          {{ formatShortDate(job.follow_up_date) }}
        </span>
      </span>
      <span
        v-if="followUpState === 'overdue'"
        class="rounded bg-rose-100 px-1.5 py-0.5 text-[11px] font-semibold text-rose-800 dark:bg-rose-950 dark:text-rose-300"
      >
        Overdue
      </span>
      <span
        v-else-if="followUpState === 'today'"
        class="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300"
      >
        Due today
      </span>
    </div>

    <div class="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800/80">
      <span v-if="pending" class="text-xs font-medium text-indigo-600 dark:text-indigo-400">
        Syncing...
      </span>
      <span v-else class="text-xs text-slate-400"></span>

      <div class="flex items-center gap-2">
        <button
          type="button"
          :disabled="isTemp"
          class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          @click="emit('edit', job)"
        >
          Edit
        </button>
        <button
          type="button"
          :disabled="isTemp"
          class="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-900/70 dark:text-rose-300 dark:hover:bg-rose-950/60"
          @click="emit('delete', job)"
        >
          Delete
        </button>
      </div>
    </div>
  </article>
</template>
