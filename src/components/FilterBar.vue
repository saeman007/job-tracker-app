<script setup>
import { STATUS_OPTIONS, SOURCE_OPTIONS } from '../utils/jobs'

defineProps({
  searchQuery: {
    type: String,
    default: '',
  },
  statusFilter: {
    type: String,
    default: 'All',
  },
  sourceFilter: {
    type: String,
    default: 'All',
  },
  sortOrder: {
    type: String,
    default: 'newest',
  },
  hasActiveFilters: {
    type: Boolean,
    default: false,
  },
  filteredCount: {
    type: Number,
    default: 0,
  },
})

const emit = defineEmits([
  'update:searchQuery',
  'update:statusFilter',
  'update:sourceFilter',
  'update:sortOrder',
  'clear-filters',
  'export-csv',
])
</script>

<template>
  <section
    aria-label="Filter and search applications"
    class="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/70"
  >
    <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div class="flex flex-1 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
        <!-- Search -->
        <div class="relative flex-1 sm:min-w-[220px] sm:max-w-xs">
          <label for="job-search" class="sr-only">Search by company or role</label>
          <svg
            class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fill-rule="evenodd"
              d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
              clip-rule="evenodd"
            />
          </svg>
          <input
            id="job-search"
            type="search"
            :value="searchQuery"
            placeholder="Search company or role..."
            class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:bg-slate-950"
            @input="emit('update:searchQuery', $event.target.value)"
          />
          <button
            v-if="searchQuery"
            type="button"
            aria-label="Clear search"
            class="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            @click="emit('update:searchQuery', '')"
          >
            <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path
                d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z"
              />
            </svg>
          </button>
        </div>

        <!-- Status filter -->
        <div class="flex items-center gap-2">
          <label for="status-filter" class="sr-only">Filter by status</label>
          <select
            id="status-filter"
            :value="statusFilter"
            class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:w-auto dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:focus:border-indigo-400"
            @change="emit('update:statusFilter', $event.target.value)"
          >
            <option value="All">All statuses</option>
            <option v-for="status in STATUS_OPTIONS" :key="status" :value="status">
              {{ status }}
            </option>
          </select>

          <label for="source-filter" class="sr-only">Filter by source</label>
          <select
            id="source-filter"
            :value="sourceFilter"
            class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:w-auto dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:focus:border-indigo-400"
            @change="emit('update:sourceFilter', $event.target.value)"
          >
            <option value="All">All sources</option>
            <option v-for="source in SOURCE_OPTIONS" :key="source" :value="source">
              {{ source }}
            </option>
          </select>
        </div>

        <!-- Sort -->
        <label for="sort-order" class="sr-only">Sort by applied date</label>
        <select
          id="sort-order"
          :value="sortOrder"
          class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:focus:border-indigo-400"
          @change="emit('update:sortOrder', $event.target.value)"
        >
          <option value="newest">Applied: Newest first</option>
          <option value="oldest">Applied: Oldest first</option>
        </select>

        <button
          v-if="hasActiveFilters"
          type="button"
          class="rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          @click="emit('clear-filters')"
        >
          Clear filters
        </button>
      </div>

      <!-- Export CSV -->
      <div class="flex items-center justify-between gap-3 sm:justify-end">
        <span class="text-xs text-slate-500 tabular-nums dark:text-slate-400">
          {{ filteredCount }} result{{ filteredCount === 1 ? '' : 's' }}
        </span>
        <button
          type="button"
          :disabled="filteredCount === 0"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          @click="emit('export-csv')"
        >
          <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path
              d="M10.75 2.75a.75.75 0 00-1.5 0v8.614L6.295 8.235a.75.75 0 10-1.09 1.03l4.25 4.5a.75.75 0 001.09 0l4.25-4.5a.75.75 0 00-1.09-1.03l-2.955 3.129V2.75z"
            />
            <path
              d="M3.5 12.75a.75.75 0 00-1.5 0v2.5A2.75 2.75 0 004.75 18h10.5A2.75 2.75 0 0018 15.25v-2.5a.75.75 0 00-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5z"
            />
          </svg>
          Export CSV
        </button>
      </div>
    </div>
  </section>
</template>
