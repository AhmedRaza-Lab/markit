// Status pill from the Figma kit: small box with a 1 px coloured border, pale fill, round icon and the word.
// Colour is never the only signal: the word is always shown.
export type AnyStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_YET' | 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED' | 'ACTIVE' | 'INACTIVE'

const STYLE: Record<AnyStatus, { box: string; dot: string; label: string }> = {
  PRESENT: { box: 'border-success/40 bg-success-subtle text-success', dot: 'bg-success', label: 'Present' },
  LATE: { box: 'border-warning/40 bg-warning-subtle text-warning', dot: 'bg-warning', label: 'Late' },
  ABSENT: { box: 'border-danger/40 bg-danger-subtle text-danger', dot: 'bg-danger', label: 'Absent' },
  LEAVE: { box: 'border-leave/40 bg-leave-subtle text-leave', dot: 'bg-leave', label: 'Leave' },
  PENDING: { box: 'border-warning/40 bg-warning-subtle text-warning', dot: 'bg-warning', label: 'Pending' },
  APPROVED: { box: 'border-success/40 bg-success-subtle text-success', dot: 'bg-success', label: 'Approved' },
  REJECTED: { box: 'border-danger/40 bg-danger-subtle text-danger', dot: 'bg-danger', label: 'Rejected' },
  NOT_YET: { box: 'border-line bg-surface-muted text-muted', dot: 'bg-faint', label: 'Not yet' },
  SCHEDULED: { box: 'border-line bg-surface-muted text-muted', dot: 'bg-faint', label: 'Scheduled' },
  // Live is blue, not red: red means Absent / Rejected in this app
  LIVE: { box: 'border-primary/40 bg-primary-subtle text-primary', dot: 'bg-primary', label: 'Live' },
  ENDED: { box: 'border-line bg-white text-muted', dot: 'bg-faint', label: 'Ended' },
  CANCELLED: { box: 'border-line bg-surface-muted text-muted line-through', dot: 'bg-faint', label: 'Cancelled' },
  // People: Active is quiet (it is the normal case); Inactive is grey
  ACTIVE: { box: 'border-line bg-white text-ink', dot: 'bg-success', label: 'Active' },
  INACTIVE: { box: 'border-line bg-surface-muted text-muted', dot: 'bg-faint', label: 'Inactive' },
}

// A plain text badge: small coloured dot + the word. No faces or pictograms (owner rule 2026-11-29).
export function StatusBadge({ status }: { status: AnyStatus }) {
  const s = STYLE[status]
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 rounded-md border px-2 text-xs font-medium whitespace-nowrap ${s.box}`}>
      <span className={`size-1.5 shrink-0 rounded-full ${s.dot}`} aria-hidden />
      {s.label}
    </span>
  )
}

// "09:05" from an ISO date string
export const timeOf = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''
