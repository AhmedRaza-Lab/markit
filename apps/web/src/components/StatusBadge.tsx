// Status pill (Design System v2): rounded pill, soft fill and darker text of the same colour, the word always shown.
// Colour is never the only signal: the word is always there.
export type AnyStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_YET' | 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED' | 'ACTIVE' | 'INACTIVE'

const STYLE: Record<AnyStatus, { box: string; label: string }> = {
  PRESENT: { box: 'bg-present-subtle text-present-ink', label: 'Present' },
  LATE: { box: 'bg-warning-subtle text-warning-ink', label: 'Late' },
  ABSENT: { box: 'bg-danger-subtle text-danger-ink', label: 'Absent' },
  LEAVE: { box: 'bg-leave-subtle text-leave-ink', label: 'On leave' },
  PENDING: { box: 'bg-warning-subtle text-warning-ink', label: 'Pending' },
  APPROVED: { box: 'bg-success-subtle text-success', label: 'Approved' },
  REJECTED: { box: 'bg-danger-subtle text-danger-ink', label: 'Rejected' },
  NOT_YET: { box: 'bg-notyet-subtle text-notyet-ink', label: 'Not yet' },
  SCHEDULED: { box: 'bg-notyet-subtle text-notyet-ink', label: 'Scheduled' },
  LIVE: { box: 'bg-primary text-white', label: 'Live' },
  ENDED: { box: 'bg-surface-soft text-muted ring-1 ring-line ring-inset', label: 'Ended' },
  CANCELLED: { box: 'bg-notyet-subtle text-muted line-through', label: 'Cancelled' },
  // People: Active is quiet (it is the normal case); Inactive is grey
  ACTIVE: { box: 'bg-surface-soft text-ink ring-1 ring-line ring-inset', label: 'Active' },
  INACTIVE: { box: 'bg-notyet-subtle text-notyet-ink', label: 'Inactive' },
}

// `text` replaces the word when a page needs a more exact one (e.g. "38 min late").
export function StatusBadge({ status, text }: { status: AnyStatus; text?: string }) {
  const s = STYLE[status]
  return (
    <span className={`inline-flex items-center rounded-xl px-2.5 py-1 text-xs font-semibold whitespace-nowrap tabular-nums ${s.box}`}>
      {text ?? s.label}
    </span>
  )
}

// "09:05" from an ISO date string
export const timeOf = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''
