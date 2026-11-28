// Status pill from the Figma kit: small box with a 1 px coloured border, pale fill, round icon and the word.
// Colour is never the only signal: the word is always shown.
export type AnyStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_YET'

const STYLE: Record<AnyStatus, { box: string; dot: string; label: string }> = {
  PRESENT: { box: 'border-success/40 bg-success-subtle text-success', dot: 'bg-success', label: 'Present' },
  LATE: { box: 'border-warning/40 bg-warning-subtle text-warning', dot: 'bg-warning', label: 'Late' },
  ABSENT: { box: 'border-danger/40 bg-danger-subtle text-danger', dot: 'bg-danger', label: 'Absent' },
  LEAVE: { box: 'border-leave/40 bg-leave-subtle text-leave', dot: 'bg-leave', label: 'Leave' },
  PENDING: { box: 'border-warning/40 bg-warning-subtle text-warning', dot: 'bg-warning', label: 'Pending' },
  APPROVED: { box: 'border-success/40 bg-success-subtle text-success', dot: 'bg-success', label: 'Approved' },
  REJECTED: { box: 'border-danger/40 bg-danger-subtle text-danger', dot: 'bg-danger', label: 'Rejected' },
  NOT_YET: { box: 'border-line bg-surface-muted text-muted', dot: 'bg-faint', label: 'Not yet' },
}

// The little white mark inside the round icon (smile, clock, frown, leaf), like Figma.
function Mark({ status }: { status: AnyStatus }) {
  const d =
    status === 'LATE' || status === 'PENDING' ? 'M6 3.5V6l1.5 1'
      : status === 'ABSENT' || status === 'REJECTED' ? 'M4.3 8.2c.9-1 2.5-1 3.4 0M4.5 4.5h0M7.5 4.5h0'
      : status === 'NOT_YET' ? 'M4 6h4'
      : 'M4.3 7c.9 1 2.5 1 3.4 0M4.5 4.5h0M7.5 4.5h0'
  return (
    <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="white" strokeWidth="1.3" strokeLinecap="round" aria-hidden>
      <path d={d} />
    </svg>
  )
}

export function StatusBadge({ status }: { status: AnyStatus }) {
  const s = STYLE[status]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border py-0.5 pr-2 pl-1 text-xs font-medium ${s.box}`}>
      <span className={`grid size-3.5 place-items-center rounded-full ${s.dot}`}>
        <Mark status={status} />
      </span>
      {s.label}
    </span>
  )
}

// "09:05" from an ISO date string
export const timeOf = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''
