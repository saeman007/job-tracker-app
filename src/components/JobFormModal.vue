<script setup>
import { reactive, ref, watch, nextTick, onUnmounted } from 'vue'
import {
  STATUS_OPTIONS,
  SOURCE_OPTIONS,
  MAX_LENGTHS,
  getTodayLocalIso,
  isValidHttpUrl,
  isValidEmail,
} from '../utils/jobs'

const props = defineProps({
  open: {
    type: Boolean,
    default: false,
  },
  job: {
    type: Object,
    default: null,
  },
  submitting: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close', 'submit'])

const firstInputRef = ref(null)

const form = reactive({
  company: '',
  role: '',
  location: '',
  job_link: '',
  source: 'LinkedIn',
  status: 'Applied',
  applied_date: '',
  salary: '',
  contact_person: '',
  contact_email: '',
  follow_up_date: '',
  notes: '',
})

const errors = reactive({
  company: '',
  role: '',
  location: '',
  status: '',
  job_link: '',
  salary: '',
  contact_person: '',
  contact_email: '',
  notes: '',
})

function resetErrors() {
  Object.keys(errors).forEach((key) => {
    errors[key] = ''
  })
}

function hydrateForm(job) {
  resetErrors()
  if (job) {
    form.company = job.company || ''
    form.role = job.role || ''
    form.location = job.location || ''
    form.job_link = job.job_link || ''
    form.source = job.source || 'LinkedIn'
    form.status = job.status || 'Applied'
    form.applied_date = job.applied_date || ''
    form.salary = job.salary || ''
    form.contact_person = job.contact_person || ''
    form.contact_email = job.contact_email || ''
    form.follow_up_date = job.follow_up_date || ''
    form.notes = job.notes || ''
  } else {
    form.company = ''
    form.role = ''
    form.location = ''
    form.job_link = ''
    form.source = 'LinkedIn'
    form.status = 'Applied'
    form.applied_date = getTodayLocalIso()
    form.salary = ''
    form.contact_person = ''
    form.contact_email = ''
    form.follow_up_date = ''
    form.notes = ''
  }
}

function handleKeydown(event) {
  if (event.key === 'Escape' && props.open && !props.submitting) {
    emit('close')
  }
}

watch(
  () => [props.open, props.job],
  ([isOpen]) => {
    if (isOpen) {
      hydrateForm(props.job)
      document.addEventListener('keydown', handleKeydown)
      nextTick(() => firstInputRef.value?.focus())
    } else {
      document.removeEventListener('keydown', handleKeydown)
    }
  },
  { immediate: true }
)

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
})

function validate() {
  resetErrors()
  let valid = true

  if (!form.company.trim()) {
    errors.company = 'Company is required.'
    valid = false
  }
  if (!form.role.trim()) {
    errors.role = 'Role is required.'
    valid = false
  }
  if (!form.status || !STATUS_OPTIONS.includes(form.status)) {
    errors.status = 'Please select a valid status.'
    valid = false
  }
  if (form.job_link.trim() && !isValidHttpUrl(form.job_link.trim())) {
    errors.job_link = 'Enter a valid URL starting with http:// or https://.'
    valid = false
  }
  if (form.contact_email.trim() && !isValidEmail(form.contact_email.trim())) {
    errors.contact_email = 'Enter a valid email address.'
    valid = false
  }

  for (const [field, maxLen] of Object.entries(MAX_LENGTHS)) {
    if (form[field].trim().length > maxLen) {
      errors[field] = `Must be ${maxLen} characters or fewer.`
      valid = false
    }
  }

  return valid
}

function handleSubmit() {
  if (!validate()) return

  emit('submit', {
    company: form.company.trim(),
    role: form.role.trim(),
    location: form.location.trim(),
    job_link: form.job_link.trim(),
    source: form.source,
    status: form.status,
    applied_date: form.applied_date,
    salary: form.salary.trim(),
    contact_person: form.contact_person.trim(),
    contact_email: form.contact_email.trim(),
    follow_up_date: form.follow_up_date,
    notes: form.notes.trim(),
  })
}

const inputClass =
  'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400'
const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300'
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="'job-modal-title'"
        @click.self="!submitting && emit('close')"
      >
        <div
          class="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
        >
          <!-- Header -->
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 id="job-modal-title" class="text-base font-semibold text-slate-900 dark:text-slate-100">
              {{ job ? 'Edit application' : 'Add application' }}
            </h2>
            <button
              type="button"
              :disabled="submitting"
              aria-label="Close modal"
              class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              @click="emit('close')"
            >
              <svg class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path
                  d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z"
                />
              </svg>
            </button>
          </div>

          <!-- Form -->
          <form class="flex-1 overflow-y-auto px-5 py-4" novalidate @submit.prevent="handleSubmit">
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <!-- Company -->
              <div>
                <label for="job-company" :class="labelClass">
                  Company <span class="text-rose-500">*</span>
                </label>
                <input
                  id="job-company"
                  ref="firstInputRef"
                  v-model="form.company"
                  type="text"
                  required
                  :maxlength="MAX_LENGTHS.company"
                  placeholder="Acme Corp"
                  :class="[inputClass, errors.company ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : '']"
                  :aria-invalid="Boolean(errors.company)"
                />
                <p v-if="errors.company" class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {{ errors.company }}
                </p>
              </div>

              <!-- Role -->
              <div>
                <label for="job-role" :class="labelClass">
                  Role <span class="text-rose-500">*</span>
                </label>
                <input
                  id="job-role"
                  v-model="form.role"
                  type="text"
                  required
                  :maxlength="MAX_LENGTHS.role"
                  placeholder="Senior Frontend Engineer"
                  :class="[inputClass, errors.role ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : '']"
                  :aria-invalid="Boolean(errors.role)"
                />
                <p v-if="errors.role" class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {{ errors.role }}
                </p>
              </div>

              <!-- Status -->
              <div>
                <label for="job-status" :class="labelClass">
                  Status <span class="text-rose-500">*</span>
                </label>
                <select
                  id="job-status"
                  v-model="form.status"
                  required
                  :class="inputClass"
                >
                  <option v-for="status in STATUS_OPTIONS" :key="status" :value="status">
                    {{ status }}
                  </option>
                </select>
                <p v-if="errors.status" class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {{ errors.status }}
                </p>
              </div>

              <!-- Source -->
              <div>
                <label for="job-source" :class="labelClass">Source</label>
                <select id="job-source" v-model="form.source" :class="inputClass">
                  <option v-for="source in SOURCE_OPTIONS" :key="source" :value="source">
                    {{ source }}
                  </option>
                </select>
              </div>

              <!-- Location -->
              <div>
                <label for="job-location" :class="labelClass">Location</label>
                <input
                  id="job-location"
                  v-model="form.location"
                  type="text"
                  :maxlength="MAX_LENGTHS.location"
                  placeholder="Remote / Bengaluru"
                  :class="inputClass"
                />
                <p v-if="errors.location" class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {{ errors.location }}
                </p>
              </div>

              <!-- Salary -->
              <div>
                <label for="job-salary" :class="labelClass">Salary</label>
                <input
                  id="job-salary"
                  v-model="form.salary"
                  type="text"
                  :maxlength="MAX_LENGTHS.salary"
                  placeholder="e.g. $120k or 24 LPA"
                  :class="inputClass"
                />
                <p v-if="errors.salary" class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {{ errors.salary }}
                </p>
              </div>

              <!-- Job Link -->
              <div class="sm:col-span-2">
                <label for="job-link" :class="labelClass">Job link</label>
                <input
                  id="job-link"
                  v-model="form.job_link"
                  type="url"
                  :maxlength="MAX_LENGTHS.job_link"
                  placeholder="https://company.com/careers/role"
                  :class="[inputClass, errors.job_link ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : '']"
                  :aria-invalid="Boolean(errors.job_link)"
                />
                <p v-if="errors.job_link" class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {{ errors.job_link }}
                </p>
              </div>

              <!-- Applied Date -->
              <div>
                <label for="job-applied-date" :class="labelClass">Applied date</label>
                <input
                  id="job-applied-date"
                  v-model="form.applied_date"
                  type="date"
                  :class="inputClass"
                />
              </div>

              <!-- Follow-up Date -->
              <div>
                <label for="job-follow-up-date" :class="labelClass">Follow-up date</label>
                <input
                  id="job-follow-up-date"
                  v-model="form.follow_up_date"
                  type="date"
                  :class="inputClass"
                />
              </div>

              <!-- Contact Person -->
              <div>
                <label for="job-contact-person" :class="labelClass">Contact person</label>
                <input
                  id="job-contact-person"
                  v-model="form.contact_person"
                  type="text"
                  :maxlength="MAX_LENGTHS.contact_person"
                  placeholder="Recruiter or hiring manager"
                  :class="inputClass"
                />
                <p v-if="errors.contact_person" class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {{ errors.contact_person }}
                </p>
              </div>

              <!-- Contact Email -->
              <div>
                <label for="job-contact-email" :class="labelClass">Contact email</label>
                <input
                  id="job-contact-email"
                  v-model="form.contact_email"
                  type="email"
                  :maxlength="MAX_LENGTHS.contact_email"
                  placeholder="recruiter@company.com"
                  :class="[inputClass, errors.contact_email ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : '']"
                  :aria-invalid="Boolean(errors.contact_email)"
                />
                <p v-if="errors.contact_email" class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {{ errors.contact_email }}
                </p>
              </div>

              <!-- Notes -->
              <div class="sm:col-span-2">
                <label for="job-notes" :class="labelClass">Notes</label>
                <textarea
                  id="job-notes"
                  v-model="form.notes"
                  rows="3"
                  :maxlength="MAX_LENGTHS.notes"
                  placeholder="Interview rounds, referral details, takeaways..."
                  :class="inputClass"
                />
                <p v-if="errors.notes" class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {{ errors.notes }}
                </p>
              </div>
            </div>

            <!-- Footer -->
            <div class="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                :disabled="submitting"
                class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                @click="emit('close')"
              >
                Cancel
              </button>
              <button
                type="submit"
                :disabled="submitting"
                class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg
                  v-if="submitting"
                  class="h-4 w-4 animate-spin"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                {{ submitting ? 'Saving...' : job ? 'Save changes' : 'Add application' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
