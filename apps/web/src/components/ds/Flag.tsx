// The one badge look for the whole app (owner's style): a soft tinted pill with a light border, a filled coloured
// circle with a small white icon on the left, and an UPPERCASE semibold label in the status colour.
// StatusBadge uses it for every status; pages use it directly for short warnings like "Act now".
// The word is always shown, so colour is never the only signal.
import { Icon, type IconName } from '../Icon'

export type FlagTone = 'danger' | 'warning' | 'leave' | 'present' | 'success' | 'notyet' | 'accent' | 'live'
const LOOK: Record<FlagTone, { box: string; dot: string }> = {
  danger: { box: 'border-danger/25 bg-danger-subtle text-danger-ink', dot: 'bg-danger text-white' },
  warning: { box: 'border-warning/25 bg-warning-subtle text-warning-ink', dot: 'bg-warning text-white' },
  leave: { box: 'border-leave/25 bg-leave-subtle text-leave-ink', dot: 'bg-leave text-white' },
  present: { box: 'border-present/30 bg-present-subtle text-present-ink', dot: 'bg-present text-white' },
  success: { box: 'border-success/25 bg-success-subtle text-success-ink', dot: 'bg-success text-white' },
  notyet: { box: 'border-notyet/20 bg-notyet-subtle text-notyet-ink', dot: 'bg-notyet text-white' },
  accent: { box: 'border-accent/25 bg-accent-soft text-accent-ink', dot: 'bg-accent text-white' },
  // Live: the one solid badge, so a running session stands out in any list
  live: { box: 'border-primary bg-primary text-white', dot: 'live-dot bg-white text-primary' },
}

type Props = { tone: FlagTone; icon?: IconName; children: string; strike?: boolean }

export function Flag({ tone, icon, children, strike }: Props) {
  const l = LOOK[tone]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-0.5 text-2xs font-semibold tracking-[0.04em] whitespace-nowrap uppercase tabular-nums ${l.box}`}>
      <span aria-hidden className={`grid size-4 shrink-0 place-items-center rounded-full ${l.dot}`}>
        {icon ? <Icon name={icon} className="size-2.5" strokeWidth={3} /> : <span className="size-1.5 rounded-full bg-current" />}
      </span>
      <span className={strike ? 'line-through' : undefined}>{children}</span>
    </span>
  )
}
