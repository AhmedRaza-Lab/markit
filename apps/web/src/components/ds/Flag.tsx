// A soft tinted chip with a filled coloured circle icon and an UPPERCASE label (the owner's preferred badge look).
// Used where a row needs a short word that says what kind of problem it is, so colour is never the only signal.
import { Icon, type IconName } from '../Icon'

export type FlagTone = 'danger' | 'warning' | 'leave' | 'present' | 'success'
const LOOK: Record<FlagTone, { box: string; dot: string }> = {
  danger: { box: 'bg-danger-subtle text-danger-ink', dot: 'bg-danger' },
  warning: { box: 'bg-warning-subtle text-warning-ink', dot: 'bg-warning' },
  leave: { box: 'bg-leave-subtle text-leave-ink', dot: 'bg-leave' },
  present: { box: 'bg-present-subtle text-present-ink', dot: 'bg-present' },
  success: { box: 'bg-success-subtle text-success', dot: 'bg-success' },
}

export function Flag({ tone, icon, children }: { tone: FlagTone; icon: IconName; children: string }) {
  const l = LOOK[tone]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1 text-[11px] leading-4 font-semibold tracking-[0.04em] whitespace-nowrap uppercase ${l.box}`}>
      <span aria-hidden className={`grid size-4 place-items-center rounded-full text-white ${l.dot}`}><Icon name={icon} className="size-2.5" /></span>
      {children}
    </span>
  )
}
