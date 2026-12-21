<script setup>
import { computed } from 'vue'

const props = defineProps({
  status: {
    type: String,
    required: true,
  },
  interactive: {
    type: Boolean,
    default: false,
  },
})

const STATUS_STYLES = {
  Wishlist: {
    badge:
      'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
    dot: 'bg-slate-400 dark:bg-slate-400',
  },
  Applied: {
    badge:
      'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-800/70',
    dot: 'bg-blue-500 dark:bg-blue-400',
  },
  Interview: {
    badge:
      'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800/70',
    dot: 'bg-amber-500 dark:bg-amber-400',
  },
  Offer: {
    badge:
      'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/70',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
  },
  Rejected: {
    badge:
      'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800/70',
    dot: 'bg-rose-500 dark:bg-rose-400',
  },
  Ghosted: {
    badge:
      'bg-purple-50 text-purple-700 ring-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:ring-purple-800/70',
    dot: 'bg-purple-500 dark:bg-purple-400',
  },
}

const style = computed(() => STATUS_STYLES[props.status] || STATUS_STYLES.Wishlist)
</script>

<template>
  <span
    :class="[
      'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap transition-colors',
      style.badge,
      interactive ? 'pr-2' : '',
    ]"
  >
    <span :class="['h-1.5 w-1.5 rounded-full shrink-0', style.dot]" aria-hidden="true" />
    <span>{{ status }}</span>
    <svg
      v-if="interactive"
      class="h-3 w-3 opacity-60 shrink-0"
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fill-rule="evenodd"
        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
        clip-rule="evenodd"
      />
    </svg>
  </span>
</template>
