export const STATUS_OPTIONS = [
  'Wishlist',
  'Applied',
  'Interview',
  'Offer',
  'Rejected',
  'Ghosted',
]

export const SOURCE_OPTIONS = [
  'LinkedIn',
  'Naukri',
  'Company Site',
  'Referral',
  'Other',
]

export const MAX_LENGTHS = {
  company: 150,
  role: 150,
  location: 150,
  job_link: 2000,
  salary: 100,
  contact_person: 120,
  contact_email: 254,
  notes: 4000,
}

export const CSV_HEADERS = [
  'id',
  'company',
  'role',
  'location',
  'job_link',
  'source',
  'status',
  'applied_date',
  'salary',
  'contact_person',
  'contact_email',
  'follow_up_date',
  'notes',
  'created_at',
  'updated_at',
]

export function getTodayLocalIso() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Returns 'overdue', 'today', or null for a YYYY-MM-DD follow_up_date string.
 */
export function getFollowUpState(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null
  }
  const today = getTodayLocalIso()
  if (dateStr < today) return 'overdue'
  if (dateStr === today) return 'today'
  return null
}

/**
 * Formats YYYY-MM-DD into a compact readable date without timezone shifting.
 */
export function formatShortDate(dateStr) {
  if (!dateStr) return '—'
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr)
  if (!match) return dateStr
  const [, y, m, d] = match
  const date = new Date(Number(y), Number(m) - 1, Number(d))
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function isValidHttpUrl(value) {
  if (!value) return true
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Returns a safe http(s) URL string for href attributes, or null otherwise.
 * Prevents javascript:/data: links even if a sheet cell is edited manually.
 */
export function safeHttpUrl(value) {
  const trimmed = String(value || '').trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null
  } catch {
    return null
  }
}

export function isValidEmail(value) {
  if (!value) return true
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function escapeCsvCell(raw) {
  let str = raw === null || raw === undefined ? '' : String(raw)
  // Guard against spreadsheet formula injection on CSV open in Excel/Sheets.
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function exportJobsToCsv(jobs, filenamePrefix = 'job-applications') {
  const lines = [
    CSV_HEADERS.join(','),
    ...jobs.map((job) => CSV_HEADERS.map((key) => escapeCsvCell(job[key])).join(',')),
  ]
  // Include UTF-8 BOM so Excel opens international characters cleanly.
  const csvContent = `\uFEFF${lines.join('\r\n')}`
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${filenamePrefix}-${getTodayLocalIso()}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
