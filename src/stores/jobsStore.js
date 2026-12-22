import { defineStore } from 'pinia'
import * as jobsApi from '../api/jobsApi'
import { getFollowUpState } from '../utils/jobs'

let toastSeq = 0
let tempSeq = 0

export const useJobsStore = defineStore('jobs', {
  state: () => ({
    jobs: [],
    loading: false,
    hasLoaded: false,
    error: null,
    searchQuery: '',
    statusFilter: 'All',
    sourceFilter: 'All',
    sortOrder: 'newest', // 'newest' | 'oldest'
    pendingIds: {}, // id -> true while optimistic mutation is in flight
    toasts: [],
  }),

  getters: {
    stats(state) {
      const counts = {
        total: state.jobs.length,
        Wishlist: 0,
        Applied: 0,
        Interview: 0,
        Offer: 0,
        Rejected: 0,
        Ghosted: 0,
        followUpDue: 0,
      }

      for (const job of state.jobs) {
        if (Object.prototype.hasOwnProperty.call(counts, job.status)) {
          counts[job.status] += 1
        }
        if (getFollowUpState(job.follow_up_date)) {
          counts.followUpDue += 1
        }
      }

      return counts
    },

    hasActiveFilters(state) {
      return (
        state.searchQuery.trim() !== '' ||
        state.statusFilter !== 'All' ||
        state.sourceFilter !== 'All'
      )
    },

    filteredJobs(state) {
      const query = state.searchQuery.trim().toLowerCase()

      const filtered = state.jobs.filter((job) => {
        if (state.statusFilter !== 'All' && job.status !== state.statusFilter) {
          return false
        }
        if (state.sourceFilter !== 'All' && job.source !== state.sourceFilter) {
          return false
        }
        if (query) {
          const company = String(job.company || '').toLowerCase()
          const role = String(job.role || '').toLowerCase()
          if (!company.includes(query) && !role.includes(query)) {
            return false
          }
        }
        return true
      })

      const direction = state.sortOrder === 'newest' ? -1 : 1
      return filtered.slice().sort((a, b) => {
        const aDate = String(a.applied_date || '')
        const bDate = String(b.applied_date || '')

        // Push blank applied dates to the bottom regardless of sort direction.
        if (aDate && !bDate) return -1
        if (!aDate && bDate) return 1

        if (aDate !== bDate) {
          return aDate.localeCompare(bDate) * direction
        }

        const aCreated = String(a.created_at || '')
        const bCreated = String(b.created_at || '')
        return aCreated.localeCompare(bCreated) * direction
      })
    },
  },

  actions: {
    notify(message, type = 'success', durationMs = 3500) {
      const id = ++toastSeq
      this.toasts.push({ id, message, type })
      if (durationMs > 0) {
        setTimeout(() => this.dismissToast(id), durationMs)
      }
      return id
    },

    dismissToast(id) {
      this.toasts = this.toasts.filter((toast) => toast.id !== id)
    },

    clearFilters() {
      this.searchQuery = ''
      this.statusFilter = 'All'
      this.sourceFilter = 'All'
    },

    reset() {
      this.jobs = []
      this.loading = false
      this.hasLoaded = false
      this.error = null
      this.searchQuery = ''
      this.statusFilter = 'All'
      this.sourceFilter = 'All'
      this.sortOrder = 'newest'
      this.pendingIds = {}
      this.toasts = []
    },

    isPending(id) {
      return Boolean(this.pendingIds[id])
    },

    async fetchJobs() {
      this.loading = true
      this.error = null
      try {
        const rows = await jobsApi.list()
        this.jobs = rows
        this.hasLoaded = true
      } catch (err) {
        if (err?.code === 'UNAUTHORIZED') {
          this.reset()
          return
        }
        this.error = err?.message || 'Failed to load job applications.'
      } finally {
        this.loading = false
      }
    },

    async createJob(payload) {
      const tempId = `temp-${Date.now()}-${++tempSeq}`
      const now = new Date().toISOString()
      const optimisticJob = {
        ...payload,
        id: tempId,
        created_at: now,
        updated_at: now,
      }

      this.jobs.unshift(optimisticJob)
      this.pendingIds[tempId] = true

      try {
        const created = await jobsApi.create(payload)
        const idx = this.jobs.findIndex((item) => item.id === tempId)
        if (idx !== -1) {
          this.jobs.splice(idx, 1, created)
        } else {
          this.jobs.unshift(created)
        }
        this.notify(`Added "${created.company} — ${created.role}".`, 'success')
        return created
      } catch (err) {
        this.jobs = this.jobs.filter((item) => item.id !== tempId)
        if (err?.code === 'UNAUTHORIZED') {
          this.reset()
          throw err
        }
        const message = err?.message || 'Could not add job application.'
        this.notify(message, 'error', 5000)
        throw err
      } finally {
        delete this.pendingIds[tempId]
      }
    },

    async updateJob(id, updates, successMessage = null) {
      const idx = this.jobs.findIndex((item) => item.id === id)
      if (idx === -1) return null

      const previous = { ...this.jobs[idx] }
      const optimistic = {
        ...previous,
        ...updates,
        updated_at: new Date().toISOString(),
      }

      this.jobs.splice(idx, 1, optimistic)
      this.pendingIds[id] = true

      try {
        const updated = await jobsApi.update(id, updates)
        const currentIdx = this.jobs.findIndex((item) => item.id === id)
        if (currentIdx !== -1) {
          this.jobs.splice(currentIdx, 1, updated)
        }
        this.notify(
          successMessage || `Updated "${updated.company} — ${updated.role}".`,
          'success'
        )
        return updated
      } catch (err) {
        if (err?.code === 'UNAUTHORIZED') {
          this.reset()
          throw err
        }
        const currentIdx = this.jobs.findIndex((item) => item.id === id)
        if (currentIdx !== -1) {
          this.jobs.splice(currentIdx, 1, previous)
        }
        const message = err?.message || 'Could not update job application. Reverted changes.'
        this.notify(message, 'error', 5000)
        throw err
      } finally {
        delete this.pendingIds[id]
      }
    },

    async updateStatus(id, nextStatus) {
      const existing = this.jobs.find((item) => item.id === id)
      if (!existing || existing.status === nextStatus) return null
      return this.updateJob(
        id,
        { status: nextStatus },
        `${existing.company} moved to ${nextStatus}.`
      )
    },

    async deleteJob(id) {
      const idx = this.jobs.findIndex((item) => item.id === id)
      if (idx === -1) return

      const snapshot = { ...this.jobs[idx] }
      this.jobs.splice(idx, 1)
      this.pendingIds[id] = true

      try {
        await jobsApi.remove(id)
        this.notify(`Deleted "${snapshot.company} — ${snapshot.role}".`, 'success')
      } catch (err) {
        if (err?.code === 'UNAUTHORIZED') {
          this.reset()
          throw err
        }
        const restoreIdx = Math.min(idx, this.jobs.length)
        this.jobs.splice(restoreIdx, 0, snapshot)
        const message = err?.message || 'Could not delete job application. Restored row.'
        this.notify(message, 'error', 5000)
        throw err
      } finally {
        delete this.pendingIds[id]
      }
    },
  },
})
