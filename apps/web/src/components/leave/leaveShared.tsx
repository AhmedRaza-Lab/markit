// Small pieces shared by the leave screens (apply form, my requests, review page):
// the leave types with their chip colours, date helpers ("24–25 Nov 2026", "2 days") and the TypeChip.
import type { AnyStatus } from '../StatusBadge'

export type LeaveType = 'SICK' | 'CASUAL' | 'ANNUAL' | 'OTHER'

// One leave request as the API sends it (GET /leaves)
export type LeaveItem = {
  id: number
  type: LeaveType
  fromDate: string // ISO, e.g. "2026-11-24T00:00:00.000Z"
  toDate: string
  reason: string | null
  status: AnyStatus
  user: { id: number; name: string; code: string | null; role?: 'ADMIN' | 'MANAGER' | 'MEMBER' }
  reviewedBy: { name: string } | null
}

// Chip colours from the spec: Sick red, Casual blue, Annual green, Other grey
export const LEAVE_TYPES: { value: LeaveType; short: string; label: string; chip: string }[] = [
  { value: 'SICK', short: 'Sick', label: 'Sick leave', chip: 'bg-danger-subtle text-danger' },
  { value: 'CASUAL', short: 'Casual', label: 'Casual leave', chip: 'bg-primary-subtle text-primary' },
  { value: 'ANNUAL', short: 'Annual', label: 'Annual leave', chip: 'bg-success-subtle text-success' },
  { value: 'OTHER', short: 'Other', label: 'Other', chip: 'bg-surface-muted text-muted' },
]

// The leave type is a category, not a status, so it stays neutral grey: colour is kept for Pending / Approved / Rejected.
export function TypeChip({ type }: { type: LeaveType }) {
  const t = LEAVE_TYPES.find((x) => x.value === type) ?? LEAVE_TYPES[3]!
  return <span className="inline-flex shrink-0 items-center rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-notyet-ink ring-1 ring-line-strong ring-inset">{t.label}</span>
}

// "2026-11-24" or an ISO string -> a local Date at midnight
export const toDay = (text: string) => {
  const [y, m, d] = text.slice(0, 10).split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}

// Number of calendar days from `from` to `to`, both included (0 when To is before From)
export function dayCount(from: string, to: string) {
  if (!from || !to) return 0
  const ms = toDay(to).getTime() - toDay(from).getTime()
  return ms < 0 ? 0 : Math.round(ms / 86_400_000) + 1
}

export const daysText = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-GB', opts)

// "24 Nov 2026", "24–25 Nov 2026" or "28 Nov – 2 Dec 2026"
export function rangeText(from: string, to: string) {
  const a = toDay(from)
  const b = toDay(to)
  const full = { day: 'numeric', month: 'short', year: 'numeric' } as const
  if (a.getTime() === b.getTime()) return fmt(a, full)
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) return `${a.getDate()}–${fmt(b, full)}`
  if (a.getFullYear() === b.getFullYear()) return `${fmt(a, { day: 'numeric', month: 'short' })} – ${fmt(b, full)}`
  return `${fmt(a, full)} – ${fmt(b, full)}`
}

// "Tue" or "Tue – Wed" for the live total under the date fields
export function weekdaysText(from: string, to: string) {
  const a = fmt(toDay(from), { weekday: 'short' })
  const b = fmt(toDay(to), { weekday: 'short' })
  return from === to ? a : `${a} – ${b}`
}

// Today as "2026-11-28" in local time
export const todayText = () => new Date().toLocaleDateString('en-CA')
