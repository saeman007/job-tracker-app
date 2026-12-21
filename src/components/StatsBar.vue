<script setup>
const props = defineProps({
  stats: {
    type: Object,
    required: true,
  },
  activeStatus: {
    type: String,
    default: 'All',
  },
})

const emit = defineEmits(['select-status'])

const cards = [
  {
    key: 'All',
    label: 'Total',
    accent: 'text-slate-900 dark:text-white',
    dot: 'bg-slate-400',
  },
  {
    key: 'Applied',
    label: 'Applied',
    accent: 'text-blue-700 dark:text-blue-300',
    dot: 'bg-blue-500',
  },
  {
    key: 'Interview',
    label: 'Interview',
    accent: 'text-amber-700 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  {
    key: 'Offer',
    label: 'Offer',
    accent: 'text-emerald-700 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
  {
    key: 'Rejected',
    label: 'Rejected',
    accent: 'text-rose-700 dark:text-rose-300',
    dot: 'bg-rose-500',
  },
]

function getCount(key) {
  return key === 'All' ? props.stats.total : props.stats[key] ?? 0
}

function handleClick(key) {
  if (key !== 'All' && props.activeStatus === key) {
    emit('select-status', 'All')
  } else {
    emit('select-status', key)
  }
}
</script>

<template>
  <section aria-label="Application statistics" class="space-y-2.5">
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <button
        v-for="card in cards"
        :key="card.key"
        type="button"
        :aria-pressed="activeStatus === card.key"
        :class="[
          'group flex flex-col items-start rounded-xl border px-4 py-3 text-left transition-all',
          activeStatus === card.key
            ? 'border-indigo-400 bg-white shadow-sm ring-1 ring-indigo-400/40 dark:border-indigo-500 dark:bg-slate-900 dark:ring-indigo-500/40'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700',
        ]"
        @click="handleClick(card.key)"
      >
        <span class="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <span :class="['h-2 w-2 rounded-full', card.dot]" aria-hidden="true" />
          {{ card.label }}
        </span>
        <span :class="['mt-1.5 text-2xl font-semibold tracking-tight tabular-nums', card.accent]">
          {{ getCount(card.key) }}
        </span>
      </button>
    </div>

    <div
      v-if="stats.Wishlist > 0 || stats.Ghosted > 0 || stats.followUpDue > 0"
      class="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-slate-500 dark:text-slate-400"
    >
      <span v-if="stats.Wishlist > 0" class="tabular-nums">
        Wishlist: <strong class="font-medium text-slate-700 dark:text-slate-200">{{ stats.Wishlist }}</strong>
      </span>
      <span v-if="stats.Ghosted > 0" class="tabular-nums">
        Ghosted: <strong class="font-medium text-slate-700 dark:text-slate-200">{{ stats.Ghosted }}</strong>
      </span>
      <span v-if="stats.followUpDue > 0" class="inline-flex items-center gap-1.5 font-medium text-amber-700 tabular-nums dark:text-amber-300">
        <span class="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
        {{ stats.followUpDue }} follow-up{{ stats.followUpDue === 1 ? '' : 's' }} due
      </span>
    </div>
  </section>
</template>
