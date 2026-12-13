// Status badge: one look for every status, drawn by Flag (the owner's badge style, Design System v3).
// The word is always shown, so colour is never the only signal. Live is the one solid badge, with a pulsing dot.
import { Flag, type FlagTone } from './ds/Flag'
import type { IconName } from './Icon'

export type AnyStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_YET' | 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED' | 'ACTIVE' | 'INACTIVE'

const STYLE: Record<AnyStatus, { tone: FlagTone; icon?: IconName; label: string }> = {
  PRESENT: { tone: 'present', icon: 'check', label: 'Present' },
  LATE: { tone: 'warning', icon: 'clock', label: 'Late' },
  ABSENT: { tone: 'danger', icon: 'x', label: 'Absent' },
  LEAVE: { tone: 'leave', icon: 'send', label: 'On leave' },
  PENDING: { tone: 'warning', icon: 'more', label: 'Pending' },
  APPROVED: { tone: 'success', icon: 'check', label: 'Approved' },
  REJECTED: { tone: 'danger', icon: 'x', label: 'Rejected' },
  NOT_YET: { tone: 'notyet', icon: 'minus', label: 'Not yet' },
  SCHEDULED: { tone: 'notyet', icon: 'calendar', label: 'Scheduled' },
  LIVE: { tone: 'live', label: 'Live' },
  ENDED: { tone: 'notyet', icon: 'check', label: 'Ended' },
  CANCELLED: { tone: 'notyet', icon: 'x', label: 'Cancelled' },
  // People: Active in the brand accent (the normal, healthy state); Inactive greyed out
  ACTIVE: { tone: 'accent', icon: 'check', label: 'Active' },
  INACTIVE: { tone: 'notyet', icon: 'minus', label: 'Inactive' },
}

// `text` replaces the word when a page needs a more exact one (e.g. "38 min late").
export function StatusBadge({ status, text }: { status: AnyStatus; text?: string }) {
  const s = STYLE[status]
  return <Flag tone={s.tone} icon={s.icon} strike={status === 'CANCELLED'}>{text ?? s.label}</Flag>
}

// "09:05" from an ISO date string
export const timeOf = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''
