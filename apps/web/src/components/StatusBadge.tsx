// Status pill (Design System v2, 2026-12-13 pass): dot + word on a soft fill, darker text of the same colour.
// The word is always shown, so colour is never the only signal. Live gets a pulsing white dot on solid blue.
export type AnyStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_YET' | 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED' | 'ACTIVE' | 'INACTIVE'

const STYLE: Record<AnyStatus, { box: string; dot: string; label: string }> = {
  PRESENT: { box: 'bg-present-subtle text-present-ink', dot: 'bg-present', label: 'Present' },
  LATE: { box: 'bg-warning-subtle text-warning-ink', dot: 'bg-warning', label: 'Late' },
  ABSENT: { box: 'bg-danger-subtle text-danger-ink', dot: 'bg-danger', label: 'Absent' },
  LEAVE: { box: 'bg-leave-subtle text-leave-ink', dot: 'bg-leave', label: 'On leave' },
  PENDING: { box: 'bg-warning-subtle text-warning-ink', dot: 'bg-warning', label: 'Pending' },
  APPROVED: { box: 'bg-success-subtle text-success', dot: 'bg-success', label: 'Approved' },
  REJECTED: { box: 'bg-danger-subtle text-danger-ink', dot: 'bg-danger', label: 'Rejected' },
  NOT_YET: { box: 'bg-notyet-subtle text-notyet-ink', dot: 'bg-notyet', label: 'Not yet' },
  SCHEDULED: { box: 'bg-white text-notyet-ink ring-1 ring-line-strong ring-inset', dot: 'bg-notyet/50', label: 'Scheduled' },
  LIVE: { box: 'bg-primary text-white', dot: 'live-dot bg-white', label: 'Live' },
  ENDED: { box: 'bg-notyet-subtle text-notyet-ink', dot: 'bg-notyet', label: 'Ended' },
  CANCELLED: { box: 'bg-notyet-subtle text-muted line-through', dot: 'bg-faint', label: 'Cancelled' },
  // People: Active in the teal accent (the normal, healthy state); Inactive greyed out
  ACTIVE: { box: 'bg-teal-soft text-teal-ink', dot: 'bg-teal', label: 'Active' },
  INACTIVE: { box: 'bg-notyet-subtle text-notyet-ink', dot: 'bg-faint', label: 'Inactive' },
}

// `text` replaces the word when a page needs a more exact one (e.g. "38 min late").
export function StatusBadge({ status, text }: { status: AnyStatus; text?: string }) {
  const s = STYLE[status]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full py-1 pr-2.5 pl-2 text-xs font-semibold whitespace-nowrap tabular-nums ${s.box}`}>
      <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${s.dot}`} />
      {text ?? s.label}
    </span>
  )
}

// "09:05" from an ISO date string
export const timeOf = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''
