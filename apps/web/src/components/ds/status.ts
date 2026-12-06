// The five attendance statuses of Design System v2, in the order the dashboard shows them,
// with their label, Tailwind dot colour and the colour used inside the blue hero bar.
import type { RosterStatus } from '../../api/contracts'

export const STATUS_ORDER: RosterStatus[] = ['PRESENT', 'LATE', 'ABSENT', 'LEAVE', 'NOT_YET']

export const STATUS_META: Record<RosterStatus, { label: string; dot: string; onHero: string }> = {
  PRESENT: { label: 'Present', dot: 'bg-present', onHero: '#FFFFFF' },
  LATE: { label: 'Late', dot: 'bg-warning', onHero: '#FCD34D' },
  ABSENT: { label: 'Absent', dot: 'bg-danger', onHero: '#FCA5A5' },
  LEAVE: { label: 'On leave', dot: 'bg-leave', onHero: '#67E8F9' },
  NOT_YET: { label: 'Not yet', dot: 'bg-notyet', onHero: 'rgba(255,255,255,.35)' },
}
