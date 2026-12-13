// The five attendance statuses of Design System v2, in the order the dashboard shows them,
// with their label, Tailwind dot colour and the colour used inside the brand hero bar (tokens in index.css).
import type { RosterStatus } from '../../api/contracts'

export const STATUS_ORDER: RosterStatus[] = ['PRESENT', 'LATE', 'ABSENT', 'LEAVE', 'NOT_YET']

export const STATUS_META: Record<RosterStatus, { label: string; dot: string; onHero: string }> = {
  PRESENT: { label: 'Present', dot: 'bg-present', onHero: 'var(--color-present-on-hero)' },
  LATE: { label: 'Late', dot: 'bg-warning', onHero: 'var(--color-warning-on-hero)' },
  ABSENT: { label: 'Absent', dot: 'bg-danger', onHero: 'var(--color-danger-on-hero)' },
  LEAVE: { label: 'On leave', dot: 'bg-leave', onHero: 'var(--color-leave-on-hero)' },
  NOT_YET: { label: 'Not yet', dot: 'bg-notyet', onHero: 'rgb(255 255 255 / 0.35)' },
}
